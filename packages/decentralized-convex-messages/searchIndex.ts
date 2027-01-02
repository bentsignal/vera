import { v } from "convex/values";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx } from "./_generated/server.js";
import { api, internal } from "./_generated/api.js";
import { internalMutation, mutation } from "./_generated/server.js";
import { startFill } from "./inboxFill.ts";
import { previewedUrl } from "./links.ts";
import { searchTerms } from "./searchWords.ts";

type Indexed = Pick<
  Doc<"messages">,
  | "_id"
  | "attachments"
  | "authorId"
  | "mentions"
  | "body"
  | "conversationId"
  | "deletedAt"
  | "sentAt"
>;

export async function indexText(ctx: MutationCtx, message: Indexed) {
  if (message.deletedAt !== undefined) return;
  const terms = searchTerms(message.body);
  const kinds = new Set(message.attachments.map((item) => item.kind));
  const has = [
    ...kinds,
    ...(previewedUrl(message.body) ? ["link" as const] : []),
  ];
  const mentions = message.mentions?.map((mention) => mention.accountId);
  await ctx.db.insert("searchText", {
    authorId: message.authorId,
    has: has.length ? has : undefined,
    mentions: mentions?.length ? mentions : undefined,
    conversationId: message.conversationId,
    message: message._id,
    position: String(message.sentAt).padStart(16, "0") + ":" + message._id,
    terms,
  });
}

function entry(ctx: MutationCtx, message: Indexed) {
  return ctx.db
    .query("searchText")
    .withIndex("by_message", (q) => q.eq("message", message._id))
    .unique();
}

export async function reindexText(
  ctx: MutationCtx,
  before: Indexed,
  after: Indexed | null,
) {
  const row = await entry(ctx, before);
  if (row !== null) await ctx.db.delete(row._id);
  if (after !== null) await indexText(ctx, after);
}

export async function forgetText(
  ctx: MutationCtx,
  conversationId: string,
  limit: number,
) {
  const rows = await ctx.db
    .query("searchText")
    .withIndex("by_conversation_sent", (q) =>
      q.eq("conversationId", conversationId),
    )
    .take(limit);
  for (const row of rows) await ctx.db.delete(row._id);
  return rows.length === limit;
}

export async function scheduleSweep(ctx: MutationCtx, conversationId: string) {
  await ctx.scheduler.runAfter(0, internal.searchIndex.sweep, {
    conversationId,
  });
}

export const sweep = internalMutation({
  args: { conversationId: v.string() },
  handler: async (ctx, { conversationId }) => {
    if (await forgetText(ctx, conversationId, 200))
      await scheduleSweep(ctx, conversationId);
    return null;
  },
});

const key = "searchTextWithFilters";
function status(ctx: MutationCtx) {
  return ctx.db
    .query("sequencing")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
}

/** Called by the host even on a quiet server. The cursor and each batch
 * commit together, so interrupted runs can resume on the next tick. */
export async function backfillBatch(ctx: MutationCtx, cursor: string | null) {
  const page = await ctx.db
    .query("messages")
    .paginate({ cursor, numItems: 100, maximumBytesRead: 4_000_000 });
  for (const message of page.page) {
    const row = await entry(ctx, message);
    if (row?.authorId !== undefined) continue;
    if (row) await ctx.db.delete(row._id);
    await indexText(ctx, message);
  }
  return page.isDone ? null : page.continueCursor;
}

export const fill = mutation({
  returns: v.null(),
  args: {},
  handler: async (ctx) => {
    const state = await status(ctx);
    if (state?.done) return null;
    await startFill(ctx);
    const cursor = await backfillBatch(ctx, state?.cursor ?? null);
    const next = { done: cursor === null, key, cursor: cursor ?? undefined };
    if (state === null) await ctx.db.insert("sequencing", next);
    else await ctx.db.patch(state._id, next);
    if (cursor !== null)
      await ctx.scheduler.runAfter(0, api.searchIndex.fill, {});
    return null;
  },
});
