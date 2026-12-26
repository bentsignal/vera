import type {
  SpaceMember,
  SpaceRoleInfo,
} from "@decentralized-convex/messages";

/** What a member is in a space, as their row says at its end. */
export interface Standing {
  color: string | undefined;
  label: string;
}

/** Owner, or someone's highest role and how many more they have. */
export function standingOf(
  member: SpaceMember,
  roles: readonly SpaceRoleInfo[],
) {
  if (member.role === "owner") return { color: undefined, label: "Owner" };
  const held = new Set(member.roleIds);
  const [highest, ...others] = roles.filter((role) => held.has(role.roleId));
  if (highest === undefined) return null;
  const more = others.length > 0 ? ` +${others.length}` : "";
  return { color: highest.color, label: `${highest.name}${more}` };
}
