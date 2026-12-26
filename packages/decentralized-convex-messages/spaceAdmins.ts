import type { OperationArgs } from "@decentralized-convex/plugin";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import type { MemberAccess } from "./spacePermissions.ts";
import { fail } from "./model.ts";
import { OWNER_RANK, spaceAccess } from "./spacePermissions.ts";

// Who may give out Administrator, by giving someone an `admin` role or
// making a role one: the owner, and any Administrator unless the owner
// keeps it to themselves (`ownerOnlyAdmin` on the space).

type Args = OperationArgs<
  (typeof messagesProtocol)["mutations"]["setOwnerOnlyAdmin"]
>;

/** Whether the caller may give out Administrator in `space`. */
export function canGiveAdmin(access: MemberAccess, space: Doc<"spaces">) {
  if (access.rank === OWNER_RANK) return true;
  return access.admin && space.ownerOnlyAdmin !== true;
}

/** Refuses to give out Administrator unless the caller may. */
export function requireAdminGivable(
  access: MemberAccess,
  space: Doc<"spaces">,
) {
  if (!canGiveAdmin(access, space)) fail("SPACE_PERMISSION_REQUIRED");
}

/**
 * Refuses to turn a role's Administrator switch from `before` to `after`
 * unless the caller may: turning it on is giving it out, and turning it
 * off needs only to be an Administrator.
 */
export function requireAdminChange(
  access: MemberAccess,
  space: Doc<"spaces">,
  before: boolean,
  after: boolean,
) {
  if (after && !before) requireAdminGivable(access, space);
  if (before && !after && !access.admin) fail("SPACE_PERMISSION_REQUIRED");
}

/** Keeps giving out Administrator to the owner (`on`), or not. */
export async function setOwnerOnlyAdmin(
  ctx: MutationCtx,
  self: string,
  args: Args,
) {
  const { member, space } = await spaceAccess(ctx, args.spaceId, self);
  if (member.role !== "owner") fail("SPACE_PERMISSION_REQUIRED");
  await ctx.db.patch(space._id, {
    ownerOnlyAdmin: args.on ? true : undefined,
  });
  return null;
}
