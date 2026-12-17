import { defineTable } from "convex/server";
import { v } from "convex/values";

import { quickReaction } from "./emojiShapes.ts";

// The schema's tables for emoji (schema.ts): custom emoji sets and quick
// reactions.

export const emojiTables = {
  // Custom emoji: an account's own, or a space's (`owner` is its ID).
  customEmoji: defineTable({
    addedBy: v.string(),
    emojiId: v.string(),
    name: v.string(),
    owner: v.string(),
    url: v.string(),
  })
    .index("by_emoji", ["emojiId"])
    .index("by_owner_name", ["owner", "name"]),
  // An account's quick reactions, in order, once it has changed them.
  quickReactions: defineTable({
    accountId: v.string(),
    reactions: v.array(quickReaction),
  }).index("by_account", ["accountId"]),
};
