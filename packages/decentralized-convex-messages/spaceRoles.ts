import type { OperationArgs } from "@decentralized-convex/plugin";
import { v } from "convex/values";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { messagesProtocol, SpacePermission } from "./protocol.ts";
import type { MemberAccess } from "./spacePermissions.ts";
import { internal } from "./_generated/api.js";
import { internalMutation } from "./_generated/server.js";
import {
  fail,
  getSpaceMember,
  newId,
  normalizeAddress,
  normalizeName,
} from "./model.ts";
import {
  isSpacePermission,
  MAX_SPACE_ROLES,
  SPACE_PERMISSIONS,
} from "./protocol.ts";
import {
  everyonePermissions,
  memberAccess,
  requirePermission,
  rolePermissions,
} from "./spacePermissions.ts";
import { rankedFlag } from "./spaceRanked.ts";
import { colorChange, toRoleInfo } from "./spaceRoleFields.ts";

// A space's roles: making, changing, ordering, and handing them out, and
// what Everyone may. Each needs `manageRoles`, and reaches only roles
// ranked below the caller's highest (the owner reaches all of them).

type Mutations = (typeof messagesProtocol)["mutations"];
type Args<Operation extends keyof Mutations> = OperationArgs<
  Mutations[Operation]
>;

/** Members a deleted role is taken off per run. */
const FORGET_BATCH = 200;

/** Known permissions, once each, in `SPACE_PERMISSIONS` order. */
function normalizePermissions(names: readonly string[]) {
  if (!names.every(isSpacePermission)) fail("INVALID_PERMISSION");
  return SPACE_PERMISSIONS.filter((permission) => names.includes(permission));
}

/**
 * Refuses a change to what's granted, from `before` to `after`, that
 * touches a permission the caller doesn't have themselves.
 */
function requireGrantable(
  access: MemberAccess,
  before: readonly SpacePermission[],
  after: readonly SpacePermission[],
) {
  const changed = SPACE_PERMISSIONS.filter(
    (permission) => before.includes(permission) !== after.includes(permission),
  );
  if (changed.some((permission) => !access.permissions.has(permission))) {
    fail("SPACE_PERMISSION_REQUIRED");
  }
}

/** Refuses to give a role that grants what the caller doesn't have. */
function requireGivable(access: MemberAccess, role: Doc<"spaceRoles">) {
  if (role.admin === true && !access.admin) fail("SPACE_PERMISSION_REQUIRED");
  requireGrantable(access, [], rolePermissions(role));
}

/** Refuses a role ranked at or above the caller's highest. */
function requireBelow(access: MemberAccess, role: Doc<"spaceRoles">) {
  if (role.position <= access.rank) fail("SPACE_ROLE_RANKS_ABOVE");
}

async function getRole(ctx: QueryCtx, roleId: string) {
  const role = await ctx.db
    .query("spaceRoles")
    .withIndex("by_role", (index) => index.eq("roleId", roleId))
    .unique();
  if (role === null) fail("SPACE_ROLE_NOT_FOUND");
  return role;
}

/** Numbers `roles` 0, 1, 2… in the order given. */
async function renumber(ctx: MutationCtx, roles: readonly Doc<"spaceRoles">[]) {
  for (const [position, role] of roles.entries()) {
    if (role.position !== position) await ctx.db.patch(role._id, { position });
  }
}

/** The Admin role every new space starts with, held by nobody. */
export async function insertAdminRole(
  ctx: MutationCtx,
  spaceId: string,
  self: string,
) {
  await ctx.db.insert("spaceRoles", {
    admin: true,
    name: "Admin",
    permissions: [...SPACE_PERMISSIONS],
    position: 0,
    roleId: newId("role", self),
    spaceId,
  });
}

/** A space's roles in rank order, for its members; null for anyone else. */
export async function listSpaceRoles(
  ctx: QueryCtx,
  self: string,
  spaceId: string,
) {
  if ((await getSpaceMember(ctx, spaceId, self)) === null) return null;
  const roles = await ctx.db
    .query("spaceRoles")
    .withIndex("by_space_position", (index) => index.eq("spaceId", spaceId))
    .take(MAX_SPACE_ROLES);
  return { roles: roles.map(toRoleInfo) };
}

/**
 * Makes a role, ranked below every other. Its permissions can only be
 * ones the caller has (and `admin` only if the caller has it).
 */
export async function createSpaceRole(
  ctx: MutationCtx,
  self: string,
  args: Args<"createSpaceRole">,
) {
  const { access, roles } = await requirePermission(
    ctx,
    args.spaceId,
    self,
    "manageRoles",
  );
  const roleId = newId("role", self, args.roleId);
  const existing = await ctx.db
    .query("spaceRoles")
    .withIndex("by_role", (index) => index.eq("roleId", roleId))
    .unique();
  if (existing !== null) {
    // A retry of the same create returns what's there.
    if (existing.spaceId !== args.spaceId) fail("ID_TAKEN");
    return { roleId };
  }
  if (roles.length >= MAX_SPACE_ROLES) fail("TOO_MANY_ROLES");
  const admin = args.admin === true;
  if (admin && !access.admin) fail("SPACE_PERMISSION_REQUIRED");
  const permissions = admin
    ? [...SPACE_PERMISSIONS]
    : normalizePermissions(args.permissions);
  requireGrantable(access, [], permissions);
  await ctx.db.insert("spaceRoles", {
    admin,
    ...colorChange(args.color),
    name: normalizeName(args.name),
    permissions,
    position: roles.length,
    roleId,
    spaceId: args.spaceId,
  });
  return { roleId };
}

/**
 * Renames a role, changes its color or what it grants, or moves it to `position` in
 * the order (only below the caller's highest role).
 */
export async function updateSpaceRole(
  ctx: MutationCtx,
  self: string,
  args: Args<"updateSpaceRole">,
) {
  const role = await getRole(ctx, args.roleId);
  const { access, roles } = await requirePermission(
    ctx,
    role.spaceId,
    self,
    "manageRoles",
  );
  requireBelow(access, role);
  const admin = args.admin ?? role.admin === true;
  if (admin !== (role.admin === true) && !access.admin) {
    fail("SPACE_PERMISSION_REQUIRED");
  }
  const before = rolePermissions(role);
  const after = admin
    ? [...SPACE_PERMISSIONS]
    : args.permissions === undefined
      ? before
      : normalizePermissions(args.permissions);
  requireGrantable(access, before, after);
  await ctx.db.patch(role._id, {
    admin,
    permissions: after,
    ...(args.name === undefined ? {} : { name: normalizeName(args.name) }),
    ...colorChange(args.color),
  });
  if (args.position !== undefined && args.position !== role.position) {
    await moveRole(ctx, access, roles, role, args.position);
  }
  return null;
}

/** Moves a role to `position` in the order, below the caller's highest. */
async function moveRole(
  ctx: MutationCtx,
  access: MemberAccess,
  roles: readonly Doc<"spaceRoles">[],
  role: Doc<"spaceRoles">,
  target: number,
) {
  if (!Number.isFinite(target)) fail("INVALID_POSITION");
  const position = Math.trunc(target);
  if (position <= access.rank) fail("SPACE_ROLE_RANKS_ABOVE");
  if (position < 0 || position >= roles.length) fail("INVALID_POSITION");
  const others = roles.filter((each) => each.roleId !== role.roleId);
  await renumber(ctx, [
    ...others.slice(0, position),
    role,
    ...others.slice(position),
  ]);
}

/** Deletes a role; the people who had it lose what it gave them. */
export async function deleteSpaceRole(
  ctx: MutationCtx,
  self: string,
  args: Args<"deleteSpaceRole">,
) {
  const role = await ctx.db
    .query("spaceRoles")
    .withIndex("by_role", (index) => index.eq("roleId", args.roleId))
    .unique();
  if (role === null) return null;
  const { access, roles } = await requirePermission(
    ctx,
    role.spaceId,
    self,
    "manageRoles",
  );
  requireBelow(access, role);
  await ctx.db.delete(role._id);
  await renumber(
    ctx,
    roles.filter((each) => each.roleId !== role.roleId),
  );
  await ctx.scheduler.runAfter(0, internal.spaceRoles.forgetRole, {
    roleId: role.roleId,
    spaceId: role.spaceId,
  });
  return null;
}

/** Gives someone in the space a role (`on`), or takes it away. */
export async function setSpaceMemberRole(
  ctx: MutationCtx,
  self: string,
  args: Args<"setSpaceMemberRole">,
) {
  const role = await getRole(ctx, args.roleId);
  if (role.spaceId !== args.spaceId) fail("SPACE_ROLE_NOT_FOUND");
  const { access, roles, space } = await requirePermission(
    ctx,
    args.spaceId,
    self,
    "manageRoles",
  );
  requireBelow(access, role);
  const member = await getSpaceMember(
    ctx,
    args.spaceId,
    normalizeAddress(args.accountId),
  );
  if (member === null) fail("SPACE_MEMBER_NOT_FOUND");
  // Only people ranked below the caller (never the owner, or themselves).
  if (memberAccess(space, member, roles).rank <= access.rank) {
    fail("SPACE_MEMBER_RANKS_ABOVE");
  }
  if (args.on) requireGivable(access, role);
  const held = member.roleIds ?? [];
  if (held.includes(role.roleId) === args.on) return null;
  const roleIds = args.on
    ? [...held, role.roleId]
    : held.filter((roleId) => roleId !== role.roleId);
  await ctx.db.patch(member._id, {
    ranked: rankedFlag(member.role, roleIds),
    roleIds: roleIds.length === 0 ? undefined : roleIds,
  });
  return null;
}

/** Changes what Everyone may, within what the caller may. */
export async function setEveryonePermissions(
  ctx: MutationCtx,
  self: string,
  args: Args<"setEveryonePermissions">,
) {
  const { access, space } = await requirePermission(
    ctx,
    args.spaceId,
    self,
    "manageRoles",
  );
  const after = normalizePermissions(args.permissions);
  requireGrantable(access, everyonePermissions(space), after);
  await ctx.db.patch(space._id, { everyonePermissions: after });
  return null;
}

/** Takes a deleted role off the space's members, a batch at a time. */
export const forgetRole = internalMutation({
  args: {
    after: v.optional(v.string()),
    roleId: v.string(),
    spaceId: v.string(),
  },
  handler: async (ctx, { after, roleId, spaceId }) => {
    const members = await ctx.db
      .query("spaceMembers")
      .withIndex("by_space_account", (index) => {
        const scoped = index.eq("spaceId", spaceId);
        return after === undefined ? scoped : scoped.gt("accountId", after);
      })
      .take(FORGET_BATCH + 1);
    const batch = members.slice(0, FORGET_BATCH);
    for (const member of batch) {
      if (member.roleIds?.includes(roleId) !== true) continue;
      const roleIds = member.roleIds.filter((each) => each !== roleId);
      await ctx.db.patch(member._id, {
        ranked: rankedFlag(member.role, roleIds),
        roleIds: roleIds.length === 0 ? undefined : roleIds,
      });
    }
    const last = batch.at(-1);
    if (members.length > FORGET_BATCH && last !== undefined) {
      await ctx.scheduler.runAfter(0, internal.spaceRoles.forgetRole, {
        after: last.accountId,
        roleId,
        spaceId,
      });
    }
    return null;
  },
});
