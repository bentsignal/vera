import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { QuickReaction } from "./emojiShapes.ts";
import { validReactionEmoji } from "./customEmojiNames.ts";
import { MAX_QUICK_REACTIONS } from "./emojiShapes.ts";
import { fail } from "./model.ts";

function row(ctx: QueryCtx, accountId: string) {
  return ctx.db
    .query("quickReactions")
    .withIndex("by_account", (index) => index.eq("accountId", accountId))
    .unique();
}

/** An account's quick reactions, or null until it changes them. */
export async function quickReactions(ctx: QueryCtx, accountId: string) {
  const found = await row(ctx, accountId);
  return found === null ? null : { reactions: found.reactions };
}

/** Replaces an account's quick reactions (see `setQuickReactions`). */
export async function setQuickReactions(
  ctx: MutationCtx,
  accountId: string,
  { reactions }: { reactions: readonly QuickReaction[] },
) {
  // A custom emoji is itself by its ID: two sets can share a name.
  const keys = reactions.map(({ custom, emoji }) => custom?.id ?? emoji);
  if (
    reactions.length > MAX_QUICK_REACTIONS ||
    !reactions.every(({ custom, emoji }) =>
      validReactionEmoji(emoji, custom),
    ) ||
    new Set(keys).size < keys.length
  ) {
    fail("INVALID_QUICK_REACTIONS");
  }
  const stored = reactions.map(({ custom, emoji }) =>
    custom === undefined
      ? { emoji }
      : { custom: { id: custom.id, url: custom.url }, emoji },
  );
  const existing = await row(ctx, accountId);
  if (existing === null) {
    await ctx.db.insert("quickReactions", { accountId, reactions: stored });
  } else {
    await ctx.db.patch(existing._id, { reactions: stored });
  }
  return null;
}
