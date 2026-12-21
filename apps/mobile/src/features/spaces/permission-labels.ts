import type { SpacePermission } from "@decentralized-convex/messages";

/** What each space permission is called in Roles. */
export const PERMISSION_LABELS = {
  editSpace: "Edit Space",
  manageChannels: "Manage Channels",
  invite: "Invite People",
  manageInvites: "Manage Invite Links",
  addEmoji: "Add Emoji",
  manageEmoji: "Manage Emoji",
  removeMembers: "Remove Members",
  manageRoles: "Manage Roles",
} as const satisfies Record<SpacePermission, string>;

/** The ID a role page takes for Everyone. */
export const EVERYONE = "everyone";
