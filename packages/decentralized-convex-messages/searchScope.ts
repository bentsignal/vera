import type { QueryCtx } from "./_generated/server.js";
import { requireAccess } from "./model.ts";

// Page the inbox independently of the results. A global search merges
// these streams the same way it merges multiple signed-in accounts.
export async function searchScope(
  ctx: QueryCtx,
  self: string,
  conversationId?: string,
  after?: string,
) {
  if (conversationId !== undefined) {
    await requireAccess(ctx, conversationId, self);
    return { ids: [conversationId], moreScopes: undefined };
  }
  const limit = 128;
  const rows = await ctx.db
    .query("inboxEntries")
    .withIndex("by_account_conversation", (q) => {
      const range = q.eq("accountId", self);
      return after === undefined ? range : range.gt("conversationId", after);
    })
    .take(limit + 1);
  const ids = rows.map((row) => row.conversationId);
  return {
    ids: ids.slice(0, limit),
    moreScopes: ids.length > limit ? ids[limit - 1] : undefined,
  };
}
