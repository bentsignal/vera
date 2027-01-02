import type { Infer } from "convex/values";
import { v } from "convex/values";

import { activityConversation, conversationKind, message } from "./shapes.ts";

export const contentKind = v.union(
  v.literal("image"),
  v.literal("video"),
  v.literal("file"),
  v.literal("link"),
);

/** Inclusive start and exclusive end, in epoch milliseconds. */
export const messageFilters = v.object({
  authorId: v.optional(v.string()),
  mentionId: v.optional(v.string()),
  kind: v.optional(conversationKind),
  has: v.optional(v.array(contentKind)),
  since: v.optional(v.number()),
  until: v.optional(v.number()),
});

export type MessageFilters = Infer<typeof messageFilters>;

/**
 * About how many messages a page of `searchMessages` finds: a page can
 * have a few more, or fewer when it stopped to keep each call small.
 */
export const SEARCH_PAGE_SIZE = 50;

/**
 * A page of what `searchMessages` finds: its messages, newest first, each
 * of their conversations, described once, and the `cursor` the next page
 * starts from, or null when every message has been searched.
 */
export const searchResults = v.object({
  moreScopes: v.optional(v.string()),
  conversations: v.array(activityConversation),
  messages: v.array(message),
  next: v.union(v.string(), v.null()),
});
