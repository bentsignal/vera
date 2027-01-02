import { defineTable } from "convex/server";
import { v } from "convex/values";

// A compact, immediately searchable copy without attachments, quotes, link
// cards or author data. Its ID changes on every edit, so stale work cannot
// attach an embedding to a different version of the message.
export const searchTables = {
  searchText: defineTable({
    conversationId: v.string(),
    message: v.id("messages"),
    position: v.string(),
    terms: v.string(),
    vector: v.optional(v.id("searchVectors")),
  })
    .index("by_conversation_sent", ["conversationId", "position"])
    .index("by_message", ["message"])
    .index("by_vector", ["vector"]),
  searchVectors: defineTable({
    conversationId: v.string(),
    source: v.id("searchText"),
    embedding: v.array(v.float64()),
  }).vectorIndex("by_embedding", {
    vectorField: "embedding",
    dimensions: 256,
    filterFields: ["conversationId"],
  }),
};
