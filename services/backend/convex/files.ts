import { ConvexError, v } from "convex/values";

import type { ActionCtx, MutationCtx } from "./_generated/server";
import {
  checkStoredUpload,
  FIRST_CHECK_MS,
  RECHECK_MS,
  uploadSettlement,
} from "../upload-check";
import {
  emojiContentType,
  localAccountId,
  MAX_UPLOAD_BYTES,
  maxUploadBytes,
  UPLOAD_WINDOW_MS,
  uploadContentType,
  uploadExtension,
  uploadOversize,
  uploadRefusal,
  uploadTooBig,
} from "../upload-limits";
import { internal } from "./_generated/api";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
} from "./_generated/server";
import { bunnyStorageConfig, presignStorageUpload } from "./bunny";
import { requireEnvironment } from "./lib";

// Messages store only public URLs, so the provider can change without
// touching message data.
//
// Only this PDS's own accounts upload here; people from other servers
// upload to their own. Each upload counts toward the account's allowance
// (upload-limits.ts) from the moment its address is made. The app uploads
// straight to bunny.net, which doesn't hold an upload to the size it was
// signed for, so each one is checked once it lands and deleted if it's
// bigger than the limit.

const kind = v.union(v.literal("image"), v.literal("video"), v.literal("file"));
/** A custom emoji's image, held to its own limit (upload-limits.ts). */
const purpose = v.optional(v.literal("emoji"));

async function requireLocalAccount(ctx: ActionCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (identity === null) {
    throw new ConvexError({ code: "AUTHENTICATED_ACCOUNT_REQUIRED" });
  }
  const accountId = localAccountId(
    identity,
    requireEnvironment("FEDERATION_DOMAIN"),
  );
  if (accountId === null) {
    throw new ConvexError({ code: "LOCAL_ACCOUNT_REQUIRED" });
  }
  return accountId;
}

/**
 * Where and how the app should upload one attachment, or with `purpose:
 * "emoji"`, a custom emoji's image (an image, at most `MAX_EMOJI_BYTES`).
 * `size` is the file's length in bytes, or 0 when the app doesn't know it.
 */
export const createUpload = action({
  args: {
    kind,
    mimeType: v.string(),
    name: v.string(),
    purpose,
    size: v.number(),
  },
  handler: async (ctx, args) => {
    const accountId = await requireLocalAccount(ctx);
    const contentType = uploadContentType(args.mimeType);
    if (args.purpose === "emoji" && !emojiContentType(contentType)) {
      throw new ConvexError({ code: "UPLOAD_NOT_IMAGE" });
    }
    const storage = bunnyStorageConfig();
    const path =
      storage === null
        ? undefined
        : `${storage.prefix}/${crypto.randomUUID()}.${uploadExtension(args.name)}`;
    await ctx.runMutation(internal.files.reserve, {
      accountId,
      kind: args.kind,
      maxBytes: maxUploadBytes(args.purpose),
      path,
      size: args.size,
    });
    if (storage === null || path === undefined) {
      return {
        protocol: "convex" as const,
        url: await ctx.storage.generateUploadUrl(),
      };
    }
    return {
      protocol: "put" as const,
      ...(await presignStorageUpload(
        storage,
        path,
        contentType,
        args.size,
      )),
    };
  },
});

/** Counts an upload toward the account's allowance, or refuses it. */
export const reserve = internalMutation({
  args: {
    accountId: v.string(),
    kind,
    maxBytes: v.optional(v.number()),
    path: v.optional(v.string()),
    size: v.number(),
  },
  handler: async (ctx, { accountId, kind, maxBytes, path, size }) => {
    const now = Date.now();
    const recent = await ctx.db
      .query("uploads")
      .withIndex("by_account", (q) =>
        q
          .eq("accountId", accountId)
          .gt("_creationTime", now - UPLOAD_WINDOW_MS),
      )
      .collect();
    const refusal = uploadRefusal(
      recent.map((upload) => ({ ...upload, createdAt: upload._creationTime })),
      size,
      now,
      maxBytes,
    );
    if (refusal !== null) throw new ConvexError({ code: refusal });
    const uploadId = await ctx.db.insert("uploads", {
      accountId,
      // Keep the declaration for an unfinished Convex storage upload.
      bytes:
        path === undefined && size > 0 ? size : (maxBytes ?? MAX_UPLOAD_BYTES),
      checked: false,
      kind,
      maxBytes,
      path,
    });
    await ctx.scheduler.runAfter(FIRST_CHECK_MS, internal.files.check, {
      attempt: 0,
      uploadId,
    });
  },
});

export const uploadOf = internalQuery({
  args: { uploadId: v.id("uploads") },
  handler: (ctx, { uploadId }) => ctx.db.get(uploadId),
});

/** Replace the reservation with the measured size, once per observation. */
export const settle = internalMutation({
  args: {
    bytes: v.union(v.number(), v.null()),
    // Older checks still in progress may send this. Derive it from bytes.
    oversize: v.optional(v.boolean()),
    uploadId: v.id("uploads"),
  },
  handler: async (ctx, { bytes, uploadId }) => {
    const upload = await ctx.db.get(uploadId);
    if (upload === null) return;
    const result = uploadSettlement(upload, bytes);
    if (result === null) return;
    if (result.recheck) {
      // A PUT started before expiry can finish after the first check.
      // Schedule atomically with the first measurement, never on a retry.
      await ctx.scheduler.runAfter(RECHECK_MS, internal.files.check, {
        attempt: 0,
        uploadId,
      });
    }
    await ctx.db.patch(uploadId, result.patch);
  },
});

export const check = internalAction({
  args: {
    attempt: v.number(),
    retry: v.optional(v.number()),
    uploadId: v.id("uploads"),
  },
  handler: async (ctx, { attempt, retry, uploadId }) => {
    const upload = await ctx.runQuery(internal.files.uploadOf, { uploadId });
    if (upload === null) return;
    async function recordSize(bytes: number | null) {
      await ctx.runMutation(internal.files.settle, { bytes, uploadId });
    }
    if (upload.path === undefined) {
      // Convex storage: completeUpload checks it, if the app finished it.
      if (!upload.checked) await recordSize(upload.bytes);
      return;
    }
    await checkStoredUpload(bunnyStorageConfig(), upload.path, {
      attempt,
      retry,
      checked: upload.checked,
      maxBytes: upload.maxBytes,
      settle: recordSize,
      schedule: async (delay, next) => {
        await ctx.scheduler.runAfter(delay, internal.files.check, {
          ...next,
          uploadId,
        });
      },
    });
  },
});

/** Turns a finished Convex storage upload into a public URL. */
export const completeUpload = mutation({
  args: {
    // Sent by app versions from 2026-11 while kinds had their own limits;
    // there's one limit now, so it's accepted and unused.
    kind: v.optional(kind),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, { storageId }) => {
    const accountId = await requireLocalAccount(ctx);
    const file = await ctx.db.system.get(storageId);
    if (file === null) throw new ConvexError({ code: "UPLOAD_NOT_FOUND" });
    const pending = await ctx.db
      .query("uploads")
      .withIndex("by_account", (q) =>
        q
          .eq("accountId", accountId)
          .gt("_creationTime", Date.now() - UPLOAD_WINDOW_MS),
      )
      .filter((q) =>
        q.and(
          q.eq(q.field("path"), undefined),
          q.eq(q.field("checked"), false),
        ),
      )
      .first();
    const oversize = uploadOversize(file.size);
    const tooBig = uploadTooBig(file.size, pending?.maxBytes);
    if (pending !== null) {
      await ctx.db.patch(pending._id, {
        bytes: file.size,
        checked: true,
        ...(oversize && { oversize }),
      });
    }
    if (tooBig || pending === null) {
      await ctx.storage.delete(storageId);
      throw new ConvexError({
        code: tooBig ? "UPLOAD_TOO_LARGE" : "UPLOAD_NOT_FOUND",
      });
    }
    const url = await ctx.storage.getUrl(storageId);
    if (url === null) throw new ConvexError({ code: "UPLOAD_NOT_FOUND" });
    return { url };
  },
});

/**
 * Operator command:
 * `npx convex run files:reset '{"accountId":"someone@vera.chat"}'`.
 * Gives someone their full allowance back, and lifts a day's stop for an
 * upload that came out too big.
 */
export const reset = internalMutation({
  args: { accountId: v.string() },
  handler: async (ctx, { accountId }) => {
    const uploads = await ctx.db
      .query("uploads")
      .withIndex("by_account", (q) => q.eq("accountId", accountId))
      .collect();
    // Keep reservations that have yet to be measured.
    await Promise.all(
      uploads
        .filter((upload) => upload.checked)
        .map((upload) => ctx.db.delete(upload._id)),
    );
  },
});

/** Hourly: forgets uploads older than the window (crons.ts). */
export const clearOld = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query("uploads")
      .withIndex("by_creation_time", (q) =>
        // An hour past the window, so the last check has run.
        q.lt("_creationTime", Date.now() - UPLOAD_WINDOW_MS - 60 * 60 * 1000),
      )
      .take(500);
    await Promise.all(old.map((row) => ctx.db.delete(row._id)));
    if (old.length === 500) {
      await ctx.scheduler.runAfter(0, internal.files.clearOld, {});
    }
  },
});
