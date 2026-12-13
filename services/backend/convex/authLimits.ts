import { v } from "convex/values";

import type { MutationCtx } from "./_generated/server";
import { authLimits, takeAuthBudget } from "../auth-limits";
import { internalMutation } from "./_generated/server";

function bucket(ctx: MutationCtx, key: string) {
  return ctx.db
    .query("authLimits")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
}

/** Charge both buckets atomically before any external work, even if it fails. */
export const take = internalMutation({
  args: {
    flow: v.union(
      v.literal("exchange"),
      v.literal("check"),
      v.literal("finish"),
    ),
    target: v.string(),
  },
  handler: async (ctx, { flow, target }) => {
    const now = Date.now();
    const limits = authLimits[flow];
    const shared = await bucket(ctx, flow);
    const sharedAt = takeAuthBudget(limits.shared, shared?.fullAt, now);
    if (sharedAt === null) return false;
    const key = `${flow}:${target}`;
    const local = await bucket(ctx, key);
    const localAt = takeAuthBudget(limits.target, local?.fullAt, now);
    if (localAt === null) return false;

    if (shared) await ctx.db.patch(shared._id, { fullAt: sharedAt });
    else await ctx.db.insert("authLimits", { key: flow, fullAt: sharedAt });
    if (local) await ctx.db.patch(local._id, { fullAt: localAt });
    else await ctx.db.insert("authLimits", { key, fullAt: localAt });

    // Fully refilled rows are equivalent to absent ones. Retire as many
    // as we could have added, so changing targets can't grow storage forever.
    const idle = await ctx.db
      .query("authLimits")
      .withIndex("by_full", (q) => q.lte("fullAt", now))
      .take(2);
    for (const row of idle) await ctx.db.delete(row._id);
    return true;
  },
});
