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

/** The permissions as a role's page groups them. */
export const PERMISSION_GROUPS = [
  {
    permissions: ["editSpace", "manageChannels", "manageRoles"],
    title: "Space",
  },
  {
    permissions: ["invite", "manageInvites", "removeMembers"],
    title: "People",
  },
  { permissions: ["addEmoji", "manageEmoji"], title: "Emoji" },
] as const satisfies readonly {
  permissions: readonly SpacePermission[];
  title: string;
}[];

/** The ID a role page takes for Everyone. */
export const EVERYONE = "everyone";
