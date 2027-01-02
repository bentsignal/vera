import type { SpaceRoleInfo } from "@decentralized-convex/messages";

/** The colors a role can have. */
export const ROLE_COLORS = [
  { name: "Red", value: "#FF3B30" },
  { name: "Orange", value: "#FF9500" },
  { name: "Yellow", value: "#FFCC00" },
  { name: "Green", value: "#34C759" },
  { name: "Teal", value: "#30B0C7" },
  { name: "Blue", value: "#007AFF" },
  { name: "Indigo", value: "#5856D6" },
  { name: "Purple", value: "#AF52DE" },
  { name: "Pink", value: "#FF2D55" },
  { name: "Brown", value: "#A2845E" },
] as const;

/** A role without a color. */
export const PLAIN_ROLE = "#8E8E93";

/** A new role's color: the first none of `roles` has. */
export function nextRoleColor(roles: readonly SpaceRoleInfo[]) {
  const used = new Set(roles.map((role) => role.color));
  const free = ROLE_COLORS.find((color) => !used.has(color.value));
  return (free ?? ROLE_COLORS[roles.length % ROLE_COLORS.length])?.value;
}

/** A role's shield, checked when it's an Administrator's. */
export function roleIcon(role: SpaceRoleInfo) {
  return role.admin
    ? ({ android: "verified_user", ios: "checkmark.shield.fill" } as const)
    : ({ android: "shield", ios: "shield.fill" } as const);
}
