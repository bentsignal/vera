import type { Doc } from "./_generated/dataModel.js";
import type { SpaceRoleInfo } from "./protocol.ts";
import { fail } from "./model.ts";
import { rolePermissions } from "./spacePermissions.ts";

// How a space's roles are stored and read (see spaceRoles.ts).

/**
 * A role's color change as stored: unchanged (absent), cleared (undefined
 * written), or a new one. Fails `INVALID_COLOR` for anything but
 * `#RRGGBB`.
 */
export function colorChange(color: string | null | undefined) {
  if (color === undefined) return {};
  if (color === null) return { color: undefined };
  if (!/^#[\da-f]{6}$/i.test(color)) fail("INVALID_COLOR");
  return { color: color.toUpperCase() };
}

export function toRoleInfo(role: Doc<"spaceRoles">): SpaceRoleInfo {
  return {
    admin: role.admin === true,
    ...(role.color === undefined ? {} : { color: role.color }),
    name: role.name,
    permissions: rolePermissions(role),
    position: role.position,
    roleId: role.roleId,
  };
}
