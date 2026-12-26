import type { OperationArgs } from "@decentralized-convex/plugin";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type {
  messagesProtocol,
  SpaceInvite,
  SpaceInviteLink,
} from "./protocol.ts";
import { internal } from "./_generated/api.js";
import { scheduleJoin } from "./inboxMembers.ts";
import {
  fail,
  getSpace,
  getSpaceMember,
  normalizeMembers,
  requireSpaceRole,
} from "./model.ts";
import { clearOnJoin, pendingInvites } from "./pendingInvites.ts";
import { MAX_INVITE_LINK_LIFETIME } from "./protocol.ts";
import { forgetBadge } from "./pushBadges.ts";
import {
  mayStillInvite,
  requirePermission,
  spaceAccess,
} from "./spacePermissions.ts";
import { isLinkRevokedFor } from "./spaceRemovals.ts";

type Mutations = (typeof messagesProtocol)["mutations"];
type Args<Operation extends keyof Mutations> = OperationArgs<
  Mutations[Operation]
>;

// Letters and digits that can't be mistaken for one another when read aloud
// or retyped: no 0/O, 1/l/I.
const CODE_ALPHABET =
  "23456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 10;

function getInvite(ctx: QueryCtx, spaceId: string, accountId: string) {
  return ctx.db
    .query("spaceInvites")
    .withIndex("by_space_account", (index) =>
      index.eq("spaceId", spaceId).eq("accountId", accountId),
    )
    .unique();
}

function getLink(ctx: QueryCtx, code: string) {
  return ctx.db
    .query("spaceInviteLinks")
    .withIndex("by_code", (index) => index.eq("code", code))
    .unique();
}

/** A link's maker may change it; anyone else needs `manageInvites`. */
async function requireLinkAccess(
  ctx: QueryCtx,
  link: Doc<"spaceInviteLinks">,
  self: string,
) {
  if (link.createdBy === self) {
    await requireSpaceRole(ctx, link.spaceId, self, "member");
  } else {
    await requirePermission(ctx, link.spaceId, self, "manageInvites");
  }
}

function isExpired(link: Doc<"spaceInviteLinks">, now = Date.now()) {
  return link.expiresAt !== undefined && link.expiresAt <= now;
}

/** Members counted for an invitation; a bigger space says this many. */
const MAX_MEMBERS_COUNTED = 1_000;

function memberCount(ctx: QueryCtx, spaceId: string) {
  return ctx.db
    .query("spaceMembers")
    .withIndex("by_space_account", (index) => index.eq("spaceId", spaceId))
    .take(MAX_MEMBERS_COUNTED)
    .then((members) => members.length);
}

/** Adds the caller to a space and clears what that settles. */
async function join(ctx: MutationCtx, spaceId: string, self: string) {
  if ((await getSpaceMember(ctx, spaceId, self)) === null) {
    await ctx.db.insert("spaceMembers", {
      accountId: self,
      role: "member",
      spaceId,
    });
    await scheduleJoin(ctx, spaceId, self);
  }
  await clearOnJoin(ctx, spaceId, self);
}

export async function inviteToSpace(
  ctx: MutationCtx,
  self: string,
  args: Args<"inviteToSpace">,
) {
  await requirePermission(ctx, args.spaceId, self, "invite");
  const invited: string[] = [];
  for (const accountId of normalizeMembers(args.members, self)) {
    const isMember =
      (await getSpaceMember(ctx, args.spaceId, accountId)) !== null;
    const isInvited = (await getInvite(ctx, args.spaceId, accountId)) !== null;
    if (isMember || isInvited) continue;
    await ctx.db.insert("spaceInvites", {
      accountId,
      invitedBy: self,
      spaceId: args.spaceId,
    });
    invited.push(accountId);
  }
  if (invited.length > 0) {
    await ctx.scheduler.runAfter(0, internal.notifications.sendInvite, {
      accountIds: invited,
      invitedBy: self,
      spaceId: args.spaceId,
    });
  }
  return null;
}

export async function acceptSpaceInvite(
  ctx: MutationCtx,
  self: string,
  args: Args<"acceptSpaceInvite">,
) {
  await forgetBadge(ctx, self);
  const invite = await getInvite(ctx, args.spaceId, self);
  if (invite === null || (await getSpace(ctx, args.spaceId)) === null) {
    fail("SPACE_INVITE_NOT_FOUND");
  }
  await join(ctx, args.spaceId, self);
  return null;
}

export async function declineSpaceInvite(
  ctx: MutationCtx,
  self: string,
  args: Args<"declineSpaceInvite">,
) {
  await forgetBadge(ctx, self);
  const invite = await getInvite(ctx, args.spaceId, self);
  if (invite !== null) await ctx.db.delete(invite._id);
  return null;
}

export async function spaceInvites(ctx: QueryCtx, self: string) {
  const result: SpaceInvite[] = [];
  for (const { invite, space } of await pendingInvites(ctx, self)) {
    result.push({
      invitedAt: invite._creationTime,
      invitedBy: invite.invitedBy,
      memberCount: await memberCount(ctx, invite.spaceId),
      name: space.name,
      ...(space.photoUrl === undefined ? {} : { photoUrl: space.photoUrl }),
      spaceId: invite.spaceId,
    });
  }
  return result.sort((left, right) => right.invitedAt - left.invitedAt);
}

function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(
    bytes,
    (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length],
  ).join("");
}

function toLink(link: Doc<"spaceInviteLinks">): SpaceInviteLink {
  return {
    code: link.code,
    createdAt: link._creationTime,
    createdBy: link.createdBy,
    expiresAt: link.expiresAt ?? null,
  };
}

export async function createSpaceInviteLink(
  ctx: MutationCtx,
  self: string,
  args: Args<"createSpaceInviteLink">,
) {
  await requirePermission(ctx, args.spaceId, self, "invite");
  const { expiresIn } = args;
  if (
    expiresIn !== undefined &&
    !(expiresIn > 0 && expiresIn <= MAX_INVITE_LINK_LIFETIME)
  ) {
    fail("INVALID_EXPIRATION");
  }
  // Expired links are only ever read to be refused, so clear them out.
  const now = Date.now();
  const links = await ctx.db
    .query("spaceInviteLinks")
    .withIndex("by_space", (index) => index.eq("spaceId", args.spaceId))
    .collect();
  for (const link of links) {
    if (isExpired(link, now)) await ctx.db.delete(link._id);
  }
  let code = newCode();
  while ((await getLink(ctx, code)) !== null) code = newCode();
  const expiresAt = expiresIn === undefined ? undefined : now + expiresIn;
  await ctx.db.insert("spaceInviteLinks", {
    code,
    createdBy: self,
    expiresAt,
    spaceId: args.spaceId,
  });
  return {
    code,
    createdAt: now,
    createdBy: self,
    expiresAt: expiresAt ?? null,
  } satisfies SpaceInviteLink;
}

export async function setSpaceInviteLinkExpiry(
  ctx: MutationCtx,
  self: string,
  args: Args<"setSpaceInviteLinkExpiry">,
) {
  const link = await getLink(ctx, args.code);
  if (link === null || isExpired(link, Date.now()))
    fail("SPACE_INVITE_LINK_NOT_FOUND");
  await requireLinkAccess(ctx, link, self);
  if (link.createdBy === self) {
    await requirePermission(ctx, link.spaceId, self, "invite");
  }
  const { expiresIn } = args;
  if (
    expiresIn !== undefined &&
    !(expiresIn > 0 && expiresIn <= MAX_INVITE_LINK_LIFETIME)
  ) {
    fail("INVALID_EXPIRATION");
  }
  const expiresAt =
    expiresIn === undefined ? undefined : link._creationTime + expiresIn;
  if (expiresAt !== undefined && expiresAt <= Date.now()) {
    fail("INVALID_EXPIRATION");
  }
  await ctx.db.patch(link._id, { expiresAt });
  return toLink({ ...link, expiresAt });
}

export async function revokeSpaceInviteLink(
  ctx: MutationCtx,
  self: string,
  args: Args<"revokeSpaceInviteLink">,
) {
  const link = await getLink(ctx, args.code);
  if (link === null) return null;
  await requireLinkAccess(ctx, link, self);
  await ctx.db.delete(link._id);
  return null;
}

export async function spaceInviteLinks(
  ctx: QueryCtx,
  self: string,
  spaceId: string,
) {
  const { access } = await spaceAccess(ctx, spaceId, self);
  const links = await ctx.db
    .query("spaceInviteLinks")
    .withIndex("by_space", (index) => index.eq("spaceId", spaceId))
    .collect();
  const now = Date.now();
  const shown = links.filter(
    (link) =>
      !isExpired(link, now) &&
      (access.permissions.has("manageInvites") || link.createdBy === self),
  );
  // A link stops working while its maker can't invite.
  const makers = [...new Set(shown.map((link) => link.createdBy))];
  const live = new Set<string>();
  for (const maker of makers) {
    if (await mayStillInvite(ctx, spaceId, maker)) live.add(maker);
  }
  return shown
    .filter((link) => live.has(link.createdBy))
    .map(toLink)
    .sort((left, right) => right.createdAt - left.createdAt);
}

export async function spaceInviteLinkPreview(
  ctx: QueryCtx,
  self: string,
  code: string,
) {
  const link = await getLink(ctx, code);
  if (link === null || isExpired(link)) return null;
  // To someone removed since it was made, it's a dead link.
  if (await isLinkRevokedFor(ctx, link, self)) return null;
  if (!(await mayStillInvite(ctx, link.spaceId, link.createdBy))) return null;
  const space = await getSpace(ctx, link.spaceId);
  if (space === null) return null;
  return {
    expiresAt: link.expiresAt ?? null,
    isMember: (await getSpaceMember(ctx, link.spaceId, self)) !== null,
    memberCount: await memberCount(ctx, link.spaceId),
    name: space.name,
    ...(space.photoUrl === undefined ? {} : { photoUrl: space.photoUrl }),
    spaceId: link.spaceId,
  };
}

export async function joinSpaceWithLink(
  ctx: MutationCtx,
  self: string,
  args: Args<"joinSpaceWithLink">,
) {
  await forgetBadge(ctx, self);
  const link = await getLink(ctx, args.code);
  if (
    link === null ||
    (await getSpace(ctx, link.spaceId)) === null ||
    // An owner removed them after the link was made.
    (await isLinkRevokedFor(ctx, link, self)) ||
    !(await mayStillInvite(ctx, link.spaceId, link.createdBy))
  ) {
    fail("SPACE_INVITE_LINK_NOT_FOUND");
  }
  if (isExpired(link)) fail("SPACE_INVITE_LINK_EXPIRED");
  await join(ctx, link.spaceId, self);
  return { spaceId: link.spaceId };
}
