import { v } from "convex/values";

import type { Id } from "./_generated/dataModel.js";
import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import { internal } from "./_generated/api.js";
import { action, internalQuery, mutation, query } from "./_generated/server.js";
import { accessFinder } from "./activityScope.ts";
import { searchScope } from "./searchScope.ts";
import { spaceReads } from "./spaceReads.ts";

// Only the host can call component functions. The host supplies the
// embeddings, so the plugin doesn't need credentials or an AI SDK.
export const pending = query({
  returns: v.array(v.object({ source: v.id("searchText"), text: v.string() })),
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query("searchText")
      .withIndex("by_vector", (q) => q.eq("vector", undefined))
      .take(48);
    const inputs = await Promise.all(
      rows.map(async (row) => {
        const message = await ctx.db.get(row.message);
        if (!message || message.deletedAt !== undefined) return null;
        return { source: row._id, text: message.body };
      }),
    );
    return inputs.filter((input) => input !== null);
  },
});

export const save = mutation({
  returns: v.null(),
  args: {
    items: v.array(
      v.object({ source: v.id("searchText"), embedding: v.array(v.float64()) }),
    ),
  },
  handler: async (ctx, { items }) => {
    await saveEmbeddings(ctx, items);
    return null;
  },
});

export async function saveEmbeddings(
  ctx: MutationCtx,
  items: { source: Id<"searchText">; embedding: number[] }[],
) {
  for (const { source, embedding } of items) {
    const row = await ctx.db.get(source);
    if (!row || row.vector !== undefined || embedding.length !== 256) continue;
    const vector = await ctx.db.insert("searchVectors", {
      conversationId: row.conversationId,
      source,
      embedding,
    });
    await ctx.db.patch(source, { vector });
  }
}

const scopeArgs = { self: v.string(), conversationId: v.optional(v.string()) };

export const scope = internalQuery({
  args: { ...scopeArgs, after: v.optional(v.string()) },
  handler: async (ctx, { self, conversationId, after }) => {
    const { ids, moreScopes } = await searchScope(
      ctx,
      self,
      conversationId,
      after,
      64,
    );
    return { ids, after: moreScopes ?? null };
  },
});

async function checked(
  ctx: QueryCtx,
  self: string,
  ids: Id<"searchVectors">[],
) {
  const access = accessFinder(ctx, self, spaceReads(ctx));
  const sources = await Promise.all(
    ids.map(async (id) => {
      const row = await ctx.db.get(id);
      if (!row || !(await access(row.conversationId))) return null;
      const source = await ctx.db.get(row.source);
      return source?.vector === id ? row.source : null;
    }),
  );
  return sources.filter((id) => id !== null);
}

export const authorize = internalQuery({
  args: { self: v.string(), ids: v.array(v.id("searchVectors")) },
  handler: async (ctx, { self, ids }) => checked(ctx, self, ids),
});

interface Scope {
  ids: string[];
  after: string | null;
}
interface Candidate {
  _id: Id<"searchVectors">;
  _score: number;
}
export const nearest = action({
  returns: v.array(v.string()),
  args: { ...scopeArgs, vector: v.array(v.float64()) },
  handler: async (ctx, { vector, ...args }): Promise<string[]> => {
    let after: string | null = null;
    let best: Candidate[] = [];
    const deadline = Date.now() + 1200;
    do {
      const page: Scope = await ctx.runQuery(internal.searchVectors.scope, {
        ...args,
        after: after ?? undefined,
      });
      after = page.after;
      if (page.ids.length === 0) continue;
      const found = await ctx.vectorSearch("searchVectors", "by_embedding", {
        vector,
        limit: 24,
        filter: (q) =>
          q.or(...page.ids.map((id) => q.eq("conversationId", id))),
      });
      best = [...best, ...found]
        .sort((a, b) => b._score - a._score)
        .slice(0, 24);
    } while (after !== null && Date.now() < deadline);
    // Avoid padding results with weak associations for unrelated searches.
    const floor = 0.4;
    const ids = best.filter((hit) => hit._score >= floor).map((hit) => hit._id);
    return ctx.runQuery(internal.searchVectors.authorize, {
      self: args.self,
      ids,
    });
  },
});
