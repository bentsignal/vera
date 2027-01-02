import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import { getSpace } from "./model.ts";

// How many members a space has. Each space keeps the number
// (`memberCount`), changed wherever someone joins or leaves, so showing it
// doesn't read every member. A space from before it kept one starts
// keeping one the next time someone joins or leaves.

/** The most members read to count a space that keeps no number. */
const MAX_MEMBERS_COUNTED = 1_000;

function countMembers(ctx: QueryCtx, spaceId: string) {
  return ctx.db
    .query("spaceMembers")
    .withIndex("by_space_account", (index) => index.eq("spaceId", spaceId))
    .take(MAX_MEMBERS_COUNTED)
    .then((members) => members.length);
}

/**
 * How many members `space` has, for an invitation: one that keeps no
 * number is counted, up to `MAX_MEMBERS_COUNTED`.
 */
export function invitedSpaceMemberCount(ctx: QueryCtx, space: Doc<"spaces">) {
  return space.memberCount === undefined
    ? countMembers(ctx, space.spaceId)
    : Promise.resolve(space.memberCount);
}

/**
 * How many members `space` has, for its page: one that keeps no number is
 * known only when its first page (`firstPage` members, `more` after them)
 * has them all, since a space's page never reads every member.
 */
export function spaceMemberCount(
  space: Doc<"spaces">,
  firstPage: number,
  more: boolean,
) {
  return space.memberCount ?? (more ? undefined : firstPage);
}

/**
 * Notes that someone joined (`change` 1) or left (-1) a space, after their
 * membership row was written.
 */
export async function changeMemberCount(
  ctx: MutationCtx,
  spaceId: string,
  change: 1 | -1,
) {
  const space = await getSpace(ctx, spaceId);
  if (space === null) return;
  await ctx.db.patch(space._id, {
    memberCount:
      space.memberCount === undefined
        ? await countMembers(ctx, spaceId)
        : Math.max(0, space.memberCount + change),
  });
}
