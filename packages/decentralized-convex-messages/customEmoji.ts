import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import {
  CUSTOM_EMOJI_NAME,
  customEmojiOwner,
  isSpaceOwner,
  MAX_ACCOUNT_EMOJI,
  MAX_SPACE_EMOJI,
  validEmojiUrl,
} from "./customEmojiNames.ts";
import { fail, requireSpaceRole } from "./model.ts";

// Custom emoji sets: an account's own, kept on its home PDS, and a
// space's, kept with the space on its host. The images are public
// addresses the owner's PDS stored them at; reactions carry the address
// they were made with, so drawing one never asks the set.

function shown({
  _creationTime,
  addedBy,
  emojiId,
  name,
  url,
}: Doc<"customEmoji">) {
  return { addedAt: _creationTime, addedBy, id: emojiId, name, url };
}

/** Whose set the caller reads, or changes with `role: "owner"`. */
async function setOwner(
  ctx: QueryCtx,
  self: string,
  spaceId: string | undefined,
  role: "member" | "owner",
) {
  if (spaceId === undefined) return self;
  await requireSpaceRole(ctx, spaceId, self, role);
  return spaceId;
}

function rowsOf(ctx: QueryCtx, owner: string) {
  return ctx.db
    .query("customEmoji")
    .withIndex("by_owner_name", (index) => index.eq("owner", owner))
    .collect();
}

function byId(ctx: QueryCtx, id: string) {
  return ctx.db
    .query("customEmoji")
    .withIndex("by_emoji", (index) => index.eq("emojiId", id))
    .unique();
}

/** The caller's custom emoji, or with `spaceId`, that space's, by name. */
export async function customEmoji(
  ctx: QueryCtx,
  self: string,
  { spaceId }: { spaceId?: string },
) {
  const owner = await setOwner(ctx, self, spaceId, "member");
  return { emoji: (await rowsOf(ctx, owner)).map(shown) };
}

/**
 * Adds a custom emoji to the caller's set, or to a space's (its owners
 * only). The app makes `id` (`customEmojiId`) so it can show the emoji at
 * once; a retry with the same one is fine.
 */
export async function addCustomEmoji(
  ctx: MutationCtx,
  self: string,
  args: { id: string; name: string; spaceId?: string; url: string },
) {
  const owner = await setOwner(ctx, self, args.spaceId, "owner");
  if (!CUSTOM_EMOJI_NAME.test(args.name) || !validEmojiUrl(args.url)) {
    fail("INVALID_CUSTOM_EMOJI");
  }
  if (customEmojiOwner(args.id) !== owner) fail("INVALID_CUSTOM_EMOJI");
  const existing = await byId(ctx, args.id);
  if (existing !== null) {
    if (existing.name === args.name && existing.url === args.url) return null;
    fail("ID_TAKEN");
  }
  const rows = await rowsOf(ctx, owner);
  if (rows.some((row) => row.name === args.name)) fail("EMOJI_NAME_TAKEN");
  const limit =
    args.spaceId === undefined ? MAX_ACCOUNT_EMOJI : MAX_SPACE_EMOJI;
  if (rows.length >= limit) fail("TOO_MANY_EMOJI");
  await ctx.db.insert("customEmoji", {
    addedBy: self,
    emojiId: args.id,
    name: args.name,
    owner,
    url: args.url,
  });
  return null;
}

/**
 * Removes one of the caller's custom emoji, or a space's (its owners
 * only). Reactions already made with it keep their own copy of its image.
 */
export async function removeCustomEmoji(
  ctx: MutationCtx,
  self: string,
  { id }: { id: string },
) {
  const row = await byId(ctx, id);
  if (row === null) return null;
  if (isSpaceOwner(row.owner)) {
    await requireSpaceRole(ctx, row.owner, self, "owner");
  } else if (row.owner !== self) {
    fail("NOT_EMOJI_OWNER");
  }
  await ctx.db.delete(row._id);
  return null;
}
