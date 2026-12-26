import type { Infer } from "convex/values";
import { v } from "convex/values";

// Space permissions and roles (see .plans/spaces-overhaul.md).

/**
 * What someone in a space may do besides read and send. The owner may do
 * all of it; everyone else, what Everyone may (`everyonePermissions`)
 * plus what their roles may.
 *
 * - `editSpace`: change its name.
 * - `manageChannels`: add, rename, and delete channels.
 * - `invite`: invite people and make invite links.
 * - `manageInvites`: see, change, and delete everyone's invite links.
 * - `addEmoji`: add to its custom emoji.
 * - `manageEmoji`: remove any of its custom emoji.
 * - `removeMembers`: remove people ranked below you.
 * - `manageRoles`: make, change, and hand out roles ranked below yours,
 *   and change what Everyone may, granting only what you may yourself.
 *
 * Results carry them as plain strings, so a newer PDS can add one without
 * older apps failing to read a space; apps ignore any they don't know.
 */
export const SPACE_PERMISSIONS = [
  "editSpace",
  "manageChannels",
  "invite",
  "manageInvites",
  "addEmoji",
  "manageEmoji",
  "removeMembers",
  "manageRoles",
] as const;

export type SpacePermission = (typeof SPACE_PERMISSIONS)[number];

/** What Everyone may in a space that hasn't changed it. */
export const DEFAULT_EVERYONE_PERMISSIONS: readonly SpacePermission[] = [
  "invite",
  "addEmoji",
];

export function isSpacePermission(name: string): name is SpacePermission {
  return SPACE_PERMISSIONS.some((permission) => permission === name);
}

/** The most roles a space can have. */
export const MAX_SPACE_ROLES = 50;

/**
 * One of a space's roles. `position` orders them, 0 ranking highest: you
 * manage only roles, and remove only people, ranked below your highest
 * role, and give a role only with everything it grants. `admin` grants every permission, including any added later;
 * `permissions` then lists them all too.
 */
export const spaceRoleInfo = v.object({
  admin: v.boolean(),
  /** Its color, as `#RRGGBB` (absent: none, or an older PDS). */
  color: v.optional(v.string()),
  name: v.string(),
  permissions: v.array(v.string()),
  position: v.number(),
  roleId: v.string(),
});

export type SpaceRoleInfo = Infer<typeof spaceRoleInfo>;

/**
 * Whether someone created the space (`owner`) or joined it. Roles with
 * permissions (`spaceRoleInfo`) are apart from this, so older apps, which
 * know only these two, still read every space.
 */
export const spaceRole = v.union(v.literal("owner"), v.literal("member"));

/** One person in a space. */
export const spaceMember = v.object({
  accountId: v.string(),
  role: spaceRole,
  /** Their roles (absent from older PDSs, and when they have none). */
  roleIds: v.optional(v.array(v.string())),
});

export type SpaceMember = Infer<typeof spaceMember>;

/** A page of a space's members, by address (see `spaceMembers`). */
export const spaceMemberPage = v.object({
  members: v.array(spaceMember),
  /** The `after` for the next page, or null at the end. */
  next: v.union(v.null(), v.string()),
});

/** A space the caller has been invited to and hasn't answered. */
export const spaceInvite = v.object({
  invitedAt: v.number(),
  invitedBy: v.string(),
  memberCount: v.number(),
  name: v.string(),
  /** The space's photo (absent: none, or an older PDS). */
  photoUrl: v.optional(v.string()),
  spaceId: v.string(),
});

export type SpaceInvite = Infer<typeof spaceInvite>;

/** A link anyone signed in can join a space with, until it expires. */
export const spaceInviteLink = v.object({
  code: v.string(),
  createdAt: v.number(),
  createdBy: v.string(),
  /** Null when it never expires. */
  expiresAt: v.union(v.null(), v.number()),
});

export type SpaceInviteLink = Infer<typeof spaceInviteLink>;

/** The space an invite link leads to, shown before joining it. */
export const spaceInviteLinkPreview = v.object({
  expiresAt: v.union(v.null(), v.number()),
  isMember: v.boolean(),
  memberCount: v.number(),
  name: v.string(),
  /** The space's photo (absent: none, or an older PDS). */
  photoUrl: v.optional(v.string()),
  spaceId: v.string(),
});

export type SpaceInviteLinkPreview = Infer<typeof spaceInviteLinkPreview>;

/** The longest an invite link can last before it expires: a year. */
export const MAX_INVITE_LINK_LIFETIME = 366 * 24 * 60 * 60 * 1000;
