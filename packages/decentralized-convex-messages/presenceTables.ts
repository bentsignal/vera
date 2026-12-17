import { defineTable } from "convex/server";
import { v } from "convex/values";

// The schema's tables for who is in a conversation right now (schema.ts):
// who's typing, and who has it on screen.

export const presenceTables = {
  // Who among this PDS's accounts is typing, one row per account and
  // conversation, left behind once it times out (see `TYPING_TIMEOUT`).
  typing: defineTable({
    accountId: v.string(),
    conversationId: v.string(),
    startedAt: v.number(),
    // Typing a reply in this thread rather than in the conversation.
    threadId: v.optional(v.string()),
    typedAt: v.number(),
  })
    .index("by_conversation", ["conversationId", "typedAt"])
    // Who's typing in the conversation itself (no thread) or one thread.
    .index("by_conversation_thread_typed", [
      "conversationId",
      "threadId",
      "typedAt",
    ])
    .index("by_account_conversation", ["accountId", "conversationId"]),
  // The conversation (or thread in it) each of this PDS's accounts has on
  // screen, one row per account and conversation, as its app last said
  // (see `READING_TIMEOUT`). A push for a message there waits a moment
  // for them to read it (notifications.ts).
  readers: defineTable({
    accountId: v.string(),
    conversationId: v.string(),
    // Reading this thread rather than the conversation.
    threadId: v.optional(v.string()),
    at: v.number(),
  }).index("by_account_conversation", ["accountId", "conversationId"]),
};
