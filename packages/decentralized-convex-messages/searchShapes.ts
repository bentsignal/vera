import { v } from "convex/values";

import { activityConversation, message } from "./shapes.ts";

// What `searchMessages` answers (see search.ts).

/** The most messages `searchMessages` finds. */
export const MAX_SEARCH_RESULTS = 50;
/**
 * The conversations `searchMessages` looks through without a
 * `conversationId`: the ones with the newest activity.
 */
export const MAX_SEARCHED_CONVERSATIONS = 200;

/**
 * What `searchMessages` finds: its messages, newest first, and each of
 * their conversations, described once.
 */
export const searchResults = v.object({
  conversations: v.array(activityConversation),
  messages: v.array(message),
});
