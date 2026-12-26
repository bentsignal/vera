import type {
  Space,
  SpacePermission,
  SpaceRoleInfo,
} from "@decentralized-convex/messages";
import { DEFAULT_EVERYONE_PERMISSIONS } from "@decentralized-convex/messages";

/** What a space says about you, or what it says about a member. */
interface Access {
  readonly ownerOnlyAdmin?: boolean;
  readonly permissions?: readonly string[];
  readonly role: Space["role"];
  readonly roleIds?: readonly string[];
}

/**
 * Whether you may do `permission` in a space. Its host says what you may
 * (`permissions`); an older host doesn't, and then the owner may do
 * everything and everyone else what Everyone may by default.
 */
export function can(space: Access, permission: SpacePermission) {
  if (space.role === "owner") return true;
  return (space.permissions ?? DEFAULT_EVERYONE_PERMISSIONS).includes(
    permission,
  );
}

/**
 * Where someone ranks: the owner first (-1), then by their highest role
 * (0 is the top of the list), then everyone without one.
 */
export function rankOf(member: Access, roles: readonly SpaceRoleInfo[]) {
  if (member.role === "owner") return -1;
  const roleIds = new Set(member.roleIds);
  const held = roles.filter((role) => roleIds.has(role.roleId));
  return Math.min(Infinity, ...held.map((role) => role.position));
}

/** Members with the owner first, then by their highest role. */
export function sortByRank<Member extends Access>(
  members: readonly Member[],
  roles: readonly SpaceRoleInfo[],
) {
  return members
    .map((member) => ({ member, rank: rankOf(member, roles) }))
    .sort((left, right) =>
      left.rank === right.rank ? 0 : left.rank - right.rank,
    )
    .map(({ member }) => member);
}

/**
 * Whether you may remove `member` from the space: with `removeMembers`,
 * only people ranked below you, and never the owner.
 */
export function canRemove(
  space: Access,
  member: Access,
  roles: readonly SpaceRoleInfo[],
) {
  if (member.role === "owner" || !can(space, "removeMembers")) return false;
  return rankOf(member, roles) > rankOf(space, roles);
}

/**
 * Whether you may give `member` roles or take them away: with
 * `manageRoles`, only people ranked below you, and never the owner.
 */
export function canAssignRoles(
  space: Access,
  member: Access,
  roles: readonly SpaceRoleInfo[],
) {
  if (member.role === "owner" || !can(space, "manageRoles")) return false;
  return space.role === "owner" || rankOf(member, roles) > rankOf(space, roles);
}

/** Whether you hold an Administrator role, or own the space. */
export function isAdmin(space: Access, roles: readonly SpaceRoleInfo[]) {
  if (space.role === "owner") return true;
  const held = new Set(space.roleIds);
  return roles.some((role) => role.admin && held.has(role.roleId));
}

/**
 * Whether you may give out Administrator, by giving someone such a role
 * or making a role one: as the owner, or as an Administrator unless the
 * space keeps it to its owner.
 */
export function canGiveAdmin(space: Access, roles: readonly SpaceRoleInfo[]) {
  if (space.role === "owner") return true;
  return space.ownerOnlyAdmin !== true && isAdmin(space, roles);
}

/**
 * Whether you may give someone `role`: only with everything it grants,
 * and an Administrator role only if you may give out Administrator.
 */
export function canGiveRole(
  space: Access,
  role: SpaceRoleInfo,
  roles: readonly SpaceRoleInfo[],
) {
  if (space.role === "owner") return true;
  if (role.admin) return canGiveAdmin(space, roles);
  const mine = new Set(space.permissions);
  return role.permissions.every((permission) => mine.has(permission));
}

/**
 * Whether `address` has its home on the space's host (`space:<domain>:…`),
 * whose media takes uploads only from its own accounts: only they can
 * set the space's pictures.
 */
export function homeOnHost(address: string, spaceId: string) {
  return spaceId.split(":")[1] === address.slice(address.lastIndexOf("@") + 1);
}
