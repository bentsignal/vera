import { v } from "convex/values";

import { activityConversation, message } from "./shapes.ts";

// What `searchMessages` answers (see search.ts).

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
