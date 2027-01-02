import { defineTable } from "convex/server";
import { v } from "convex/values";

import { alertLevel } from "./shapes.ts";
import { spaceRole } from "./spaceShapes.ts";

// The schema's tables for spaces (schema.ts): the spaces, their roles,
// members, invitations, invite links, and removals. Their channels are
// `conversations`.

export const spaceTables = {
  spaces: defineTable({
    createdBy: v.string(),
    // What Everyone may (`SPACE_PERMISSIONS`); absent is
    // `DEFAULT_EVERYONE_PERMISSIONS`.
    everyonePermissions: v.optional(v.array(v.string())),
    // Its banner (2:1) and photo, in its host's media.
    bannerUrl: v.optional(v.string()),
    // How many members it has (spaceMemberCount.ts); absent from spaces
    // made before it was kept, until someone joins or leaves.
    memberCount: v.optional(v.number()),
    name: v.string(),
    photoUrl: v.optional(v.string()),
    // The order of the channels it pins for everyone; ones it leaves out
    // come last, by position (spacePins.ts).
    pinOrder: v.optional(v.array(v.string())),
    spaceId: v.string(),
  }).index("by_space", ["spaceId"]),
  // A space's roles, in rank order (`position` 0 ranks highest; kept
  // 0, 1, 2… by every change). See `spaceRoleInfo`.
  spaceRoles: defineTable({
    admin: v.optional(v.boolean()),
    color: v.optional(v.string()),
    name: v.string(),
    permissions: v.array(v.string()),
    position: v.number(),
    roleId: v.string(),
    spaceId: v.string(),
  })
    .index("by_role", ["roleId"])
    .index("by_space_position", ["spaceId", "position"]),
  spaceMembers: defineTable({
    accountId: v.string(),
    // The account's choice of alerts for the space's channels (see
    // members); absent follows its channels default.
    alerts: v.optional(alertLevel),
    // When the space's alerts were last turned back on (see members).
    alertsSince: v.optional(v.number()),
    // Alerts hidden for every channel in the space.
    muted: v.optional(v.boolean()),
    // The channels they pinned for themselves, in their order; one deleted
    // since is ignored (spacePins.ts).
    pinnedChannels: v.optional(v.array(v.string())),
    // The owner, or someone with a role: listed before everyone else, so a
    // space's member list never moves them up as its pages load (absent
    // from members from before it was kept).
    ranked: v.optional(v.literal(true)),
    role: spaceRole,
    // Their roles (`spaceRoles`); a deleted role's ID is ignored until a
    // job takes it off (spaceRoles.ts).
    roleIds: v.optional(v.array(v.string())),
    spaceId: v.string(),
  })
    .index("by_account", ["accountId"])
    .index("by_space_account", ["spaceId", "accountId"])
    .index("by_space_ranked", ["spaceId", "ranked"])
    .searchIndex("search_account", {
      filterFields: ["spaceId"],
      searchField: "accountId",
    }),
  // People invited to a space who haven't accepted or declined yet.
  spaceInvites: defineTable({
    accountId: v.string(),
    invitedBy: v.string(),
    spaceId: v.string(),
  })
    .index("by_account", ["accountId"])
    .index("by_space_account", ["spaceId", "accountId"]),
  // Links into a space; `expiresAt` is absent on ones that never expire.
  spaceInviteLinks: defineTable({
    code: v.string(),
    createdBy: v.string(),
    expiresAt: v.optional(v.number()),
    spaceId: v.string(),
  })
    .index("by_code", ["code"])
    .index("by_space", ["spaceId"]),
  // People an owner removed from a space: invite links made before the
  // row was created don't let them back in (spaceRemovals.ts).
  spaceRemovals: defineTable({
    accountId: v.string(),
    spaceId: v.string(),
  }).index("by_space_account", ["spaceId", "accountId"]),
};
