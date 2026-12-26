import type { Doc } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";
import type { SpacePermission } from "./protocol.ts";
import { fail, getSpace, getSpaceMember } from "./model.ts";
import {
  DEFAULT_EVERYONE_PERMISSIONS,
  isSpacePermission,
  MAX_SPACE_ROLES,
  SPACE_PERMISSIONS,
} from "./protocol.ts";

// Who may change a space. Only the space's host (the PDS that stores it)
// decides, here, on every write; see .plans/spaces-overhaul.md.

/** Ranks above every role: the owner's. */
export const OWNER_RANK = -1;

/** What Everyone may in a space. */
export function everyonePermissions(space: Doc<"spaces">) {
  return (space.everyonePermissions ?? DEFAULT_EVERYONE_PERMISSIONS).filter(
    isSpacePermission,
  );
}

/** What a role grants. */
export function rolePermissions(role: Doc<"spaceRoles">): SpacePermission[] {
  return role.admin === true
    ? [...SPACE_PERMISSIONS]
    : role.permissions.filter(isSpacePermission);
}

/** A space's roles, in rank order. */
export function spaceRoles(ctx: QueryCtx, spaceId: string) {
  return ctx.db
    .query("spaceRoles")
    .withIndex("by_space_position", (index) => index.eq("spaceId", spaceId))
    .take(MAX_SPACE_ROLES);
}

/**
 * What a member may do, and their rank: `OWNER_RANK` for the owner, else
 * their highest role's position, or `Infinity` with none. Roles that no
 * longer exist are left out.
 */
export function memberAccess(
  space: Doc<"spaces">,
  member: Doc<"spaceMembers">,
  roles: readonly Doc<"spaceRoles">[],
) {
  if (member.role === "owner") {
    return {
      admin: true,
      permissions: new Set<SpacePermission>(SPACE_PERMISSIONS),
      rank: OWNER_RANK,
      roleIds: roles
        .filter((role) => member.roleIds?.includes(role.roleId) === true)
        .map((role) => role.roleId),
    };
  }
  const held = roles.filter(
    (role) => member.roleIds?.includes(role.roleId) === true,
  );
  const permissions = new Set<SpacePermission>(everyonePermissions(space));
  for (const role of held) {
    for (const permission of rolePermissions(role)) permissions.add(permission);
  }
  return {
    admin: held.some((role) => role.admin === true),
    permissions,
    rank: Math.min(Infinity, ...held.map((role) => role.position)),
    roleIds: held.map((role) => role.roleId),
  };
}

export type MemberAccess = ReturnType<typeof memberAccess>;

/** The space, the caller's membership, the roles, and what the caller may. */
export async function spaceAccess(
  ctx: QueryCtx,
  spaceId: string,
  accountId: string,
) {
  const [space, member, roles] = await Promise.all([
    getSpace(ctx, spaceId),
    getSpaceMember(ctx, spaceId, accountId),
    spaceRoles(ctx, spaceId),
  ]);
  if (space === null || member === null) fail("SPACE_NOT_FOUND");
  return { access: memberAccess(space, member, roles), member, roles, space };
}

/**
 * The space and the caller's place in it, if the caller may do
 * `permission` there; otherwise fails with `SPACE_PERMISSION_REQUIRED`.
 */
export async function requirePermission(
  ctx: QueryCtx,
  spaceId: string,
  accountId: string,
  permission: SpacePermission,
) {
  const found = await spaceAccess(ctx, spaceId, accountId);
  if (!found.access.permissions.has(permission)) {
    fail("SPACE_PERMISSION_REQUIRED");
  }
  return found;
}

/** The channel and its space's access for the caller, needing `permission`. */
export async function requireChannelPermission(
  ctx: QueryCtx,
  channel: Doc<"conversations"> | null,
  accountId: string,
  permission: SpacePermission,
) {
  if (channel?.kind !== "channel" || channel.spaceId === undefined) {
    fail("CHANNEL_NOT_FOUND");
  }
  await requirePermission(ctx, channel.spaceId, accountId, permission);
  return channel;
}

/**
 * Whether `accountId` is still in the space and may invite: an invitation
 * or link stops working once its maker can't.
 */
export async function mayStillInvite(
  ctx: QueryCtx,
  spaceId: string,
  accountId: string,
) {
  const [space, member, roles] = await Promise.all([
    getSpace(ctx, spaceId),
    getSpaceMember(ctx, spaceId, accountId),
    spaceRoles(ctx, spaceId),
  ]);
  if (space === null || member === null) return false;
  return memberAccess(space, member, roles).permissions.has("invite");
}
