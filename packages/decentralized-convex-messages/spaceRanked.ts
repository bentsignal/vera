import type { Doc } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";
import { getSpaceMember } from "./model.ts";
import { SPACE_PAGE_SIZE } from "./protocol.ts";

/** A member's `ranked`: the owner, or someone with a role. */
export function rankedFlag(
  role: Doc<"spaceMembers">["role"],
  roleIds: string[],
) {
  return role === "owner" || roleIds.length > 0 ? true : undefined;
}

/** The most ranked members a space lists before its first page. */
const MAX_RANKED_LISTED = SPACE_PAGE_SIZE;

/**
 * The owner and people with roles (`ranked`), listed before a space's
 * first page so an app sorting by rank doesn't move them up as later
 * pages load. Later pages list them again by address; apps keep the first.
 */
export async function rankedMembers(ctx: QueryCtx, space: Doc<"spaces">) {
  const ranked = await ctx.db
    .query("spaceMembers")
    .withIndex("by_space_ranked", (index) =>
      index.eq("spaceId", space.spaceId).eq("ranked", true),
    )
    .take(MAX_RANKED_LISTED);
  if (ranked.some((member) => member.role === "owner")) return ranked;
  // An owner from before `ranked` was kept.
  const owner = await getSpaceMember(ctx, space.spaceId, space.createdBy);
  return owner?.role === "owner" ? [owner, ...ranked] : ranked;
}
