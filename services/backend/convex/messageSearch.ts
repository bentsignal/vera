import { embed, embedMany } from "ai";
import { v } from "convex/values";

import { currentSends, takeSend } from "../send-limits";
import { localAccountId } from "../upload-limits";
import { components, internal } from "./_generated/api";
import { action, internalAction, internalMutation } from "./_generated/server";
import { requireEnvironment } from "./lib";
import { embeddingModel } from "./memory";

// This module loads only for an AI search or the background worker.
// Never fall back to a provider that doesn't support ZDR.
const providerOptions = {
  convexGateway: { dimensions: 256 },
  openaiCompatible: { dimensions: 256 },
};
const messages = components.messages;
function enabled() {
  const setting = process.env.SEMANTIC_SEARCH;
  return setting === undefined
    ? process.env.FEDERATION_DOMAIN === "vera.chat"
    : setting === "1";
}

export const allowance = internalMutation({
  args: { accountId: v.string() },
  handler: async (ctx, { accountId }) => {
    const existing = await ctx.db
      .query("searchLimits")
      .withIndex("by_account", (q) => q.eq("accountId", accountId))
      .unique();
    const result = takeSend(currentSends(existing, accountId, Date.now()));
    if (!result.ok) return false;
    if (existing === null) await ctx.db.insert("searchLimits", result.bucket);
    else await ctx.db.replace(existing._id, result.bucket);
    return true;
  },
});

// Returns opaque candidate IDs only. The messages query resolves them
// under live authorization, alongside the keyword matches.
export const related = action({
  args: { conversationId: v.optional(v.string()), text: v.string() },
  handler: async (ctx, { conversationId, text }): Promise<string[]> => {
    if (!enabled() || !text.trim() || text.length > 1000) return [];
    const self = localAccountId(
      await ctx.auth.getUserIdentity(),
      requireEnvironment("FEDERATION_DOMAIN"),
    );
    if (
      !self ||
      !(await ctx.runMutation(internal.messageSearch.allowance, {
        accountId: self,
      }))
    )
      return [];
    try {
      const { embedding } = await embed({
        model: embeddingModel(),
        providerOptions,
        value: text,
        maxRetries: 0,
      });
      return await ctx.runAction(messages.searchVectors.nearest, {
        self,
        conversationId,
        vector: embedding,
      });
    } catch {
      // Do not log search text, provider response bodies or retry without ZDR.
      console.warn("Semantic lookup unavailable");
      return [];
    }
  },
});

// One shared tick, even for a quiet inbox. A failed action leaves unsaved
// rows pending for the next tick. A fresh version replaces an edit in flight.
export const build = internalAction({
  args: {},
  handler: async (ctx): Promise<number> => {
    const until = Date.now() + 45000;
    while (await ctx.runMutation(messages.searchIndex.fill, {})) {
      if (Date.now() > until) break;
    }
    if (!enabled()) return 0;
    let count = 0;
    do {
      const inputs = await ctx.runQuery(messages.searchVectors.pending, {});
      if (!inputs.length) break;
      try {
        const { embeddings } = await embedMany({
          model: embeddingModel(),
          providerOptions,
          // Bound even a worst-case UTF-8 input to 8,000 bytes, so one long
          // import cannot block the rest of the queue. Lexical search keeps it all.
          values: inputs.map(({ text }) =>
            Array.from(text).slice(0, 2000).join(""),
          ),
          maxRetries: 0,
        });
        const items = inputs.map(({ source }, i) => ({
          source,
          embedding: embeddings[i] ?? [],
        }));
        if (items.some((item) => item.embedding.length !== 256)) break;
        await ctx.runMutation(messages.searchVectors.save, { items });
        count += items.length;
      } catch {
        console.warn("Message embeddings deferred");
        break;
      }
    } while (Date.now() < until);
    return count;
  },
});
