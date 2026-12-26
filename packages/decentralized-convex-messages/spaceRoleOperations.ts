import { defineOperation } from "@decentralized-convex/plugin";
import { v } from "convex/values";

/** The writes that change a space's roles, part of `messagesProtocol`. */
export const spaceRoleMutations = {
  /**
   * Makes a role in a space, ranked below every other (`manageRoles`).
   * It may grant only what the caller may, and `admin` (every
   * permission, later ones too) only if the caller has it. App-made
   * IDs: see `createdId` (kind `role`).
   */
  createSpaceRole: defineOperation({
    args: v.object({
      admin: v.optional(v.boolean()),
      color: v.optional(v.string()),
      name: v.string(),
      permissions: v.array(v.string()),
      roleId: v.optional(v.string()),
      spaceId: v.string(),
    }),
    returns: v.object({ roleId: v.string() }),
  }),
  /**
   * Renames a role ranked below the caller's highest, changes its color
   * (null clears it) or what it grants (as in `createSpaceRole`), or
   * moves it to `position` in the order, still below the caller's
   * (`manageRoles`).
   */
  updateSpaceRole: defineOperation({
    args: v.object({
      admin: v.optional(v.boolean()),
      color: v.optional(v.union(v.null(), v.string())),
      name: v.optional(v.string()),
      permissions: v.optional(v.array(v.string())),
      position: v.optional(v.number()),
      roleId: v.string(),
    }),
    returns: v.null(),
  }),
  /** Deletes a role ranked below the caller's highest (`manageRoles`). */
  deleteSpaceRole: defineOperation({
    args: v.object({ roleId: v.string() }),
    returns: v.null(),
  }),
  /**
   * Gives someone in a space a role ranked below the caller's highest
   * (`on`), or takes it away (`manageRoles`).
   */
  setSpaceMemberRole: defineOperation({
    args: v.object({
      accountId: v.string(),
      on: v.boolean(),
      roleId: v.string(),
      spaceId: v.string(),
    }),
    returns: v.null(),
  }),
  /**
   * Sets what Everyone in a space may (`manageRoles`), changing only
   * permissions the caller has.
   */
  setEveryonePermissions: defineOperation({
    args: v.object({ permissions: v.array(v.string()), spaceId: v.string() }),
    returns: v.null(),
  }),
  /**
   * Sets whether only the owner may give Administrator roles, or make a
   * role one (`on`), or any Administrator may too. Only the owner may.
   */
  setOwnerOnlyAdmin: defineOperation({
    args: v.object({ on: v.boolean(), spaceId: v.string() }),
    returns: v.null(),
  }),
};
