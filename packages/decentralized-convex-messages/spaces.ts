import type { OperationArgs } from "@decentralized-convex/plugin";

import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { upsertEntry } from "./inboxEntries.ts";
import {
  scheduleChannelEntries,
  scheduleForget,
  scheduleJoin,
  scheduleLeave,
} from "./inboxMembers.ts";
import { requireInboxRoom } from "./joinDefaults.ts";
import {
  fail,
  getConversation,
  getSpace,
  getSpaceMember,
  isRetriedCreate,
  newId,
  normalizeAddress,
  normalizeMembers,
  normalizeName,
  requireSpaceRole,
} from "./model.ts";
import { channelName } from "./naming.ts";
import { clearOnJoin } from "./pendingInvites.ts";
import { MAX_PINNED_CHANNELS } from "./protocol.ts";
import { forgetBadge } from "./pushBadges.ts";
import {
  memberAccess,
  requireChannelPermission,
  requirePermission,
} from "./spacePermissions.ts";
import { noteRemoval } from "./spaceRemovals.ts";
import { insertAdminRole } from "./spaceRoles.ts";
import { pictureChange } from "./spaceUpdates.ts";
import { deleteThreads } from "./threads.ts";

type Mutations = (typeof messagesProtocol)["mutations"];
type Args<Operation extends keyof Mutations> = OperationArgs<
  Mutations[Operation]
>;

function normalizeChannelName(value: string) {
  return normalizeName(channelName(value));
}

async function requireChannelManager(
  ctx: QueryCtx,
  conversationId: string,
  self: string,
) {
  return requireChannelPermission(
    ctx,
    await getConversation(ctx, conversationId),
    self,
    "manageChannels",
  );
}

/**
 * Creates a space owned by the caller, with a #general channel pinned to
 * its page and an Admin role nobody has yet.
 */
export async function createSpace(
  ctx: MutationCtx,
  self: string,
  args: Args<"createSpace">,
) {
  const spaceId = newId("space", self, args.spaceId);
  const generalId = newId("channel", self, args.generalChannelId);
  if (isRetriedCreate(await getSpace(ctx, spaceId), self, () => true)) {
    return { spaceId };
  }
  if ((await getConversation(ctx, generalId)) !== null) fail("ID_TAKEN");
  await ctx.db.insert("spaces", {
    createdBy: self,
    name: normalizeName(args.name),
    spaceId,
  });
  await ctx.db.insert("spaceMembers", {
    accountId: self,
    role: "owner",
    spaceId,
  });
  await insertAdminRole(ctx, spaceId, self);
  const id = await ctx.db.insert("conversations", {
    conversationId: generalId,
    createdBy: self,
    kind: "channel",
    name: "general",
    pinned: true,
    position: 0,
    spaceId,
    updatedAt: Date.now(),
  });
  const general = await ctx.db.get(id);
  if (general !== null) {
    await upsertEntry(ctx, self, general, { activityAt: general.updatedAt });
  }
  return { spaceId };
}

export async function renameSpace(
  ctx: MutationCtx,
  self: string,
  args: Args<"renameSpace">,
) {
  const { space } = await requirePermission(
    ctx,
    args.spaceId,
    self,
    "editSpace",
  );
  await ctx.db.patch(space._id, { name: normalizeName(args.name) });
  return null;
}

/** Adds people without asking; see `inviteToSpace` for invitations. */
export async function addSpaceMembers(
  ctx: MutationCtx,
  self: string,
  args: Args<"addSpaceMembers">,
) {
  await requirePermission(ctx, args.spaceId, self, "invite");
  for (const accountId of normalizeMembers(args.members, self)) {
    if ((await getSpaceMember(ctx, args.spaceId, accountId)) === null) {
      await ctx.db.insert("spaceMembers", {
        accountId,
        role: "member",
        spaceId: args.spaceId,
      });
      await scheduleJoin(ctx, args.spaceId, accountId);
    }
    // In the space, they've nothing left to answer.
    await clearOnJoin(ctx, args.spaceId, accountId);
  }
  return null;
}

/**
 * Anyone may leave; removing someone else takes `removeMembers`, and only
 * reaches people ranked below the caller. Owners cannot leave or be
 * removed. Someone removed can't rejoin with a link made before
 * (spaceRemovals.ts).
 */
export async function removeSpaceMember(
  ctx: MutationCtx,
  self: string,
  args: Args<"removeSpaceMember">,
) {
  const target = normalizeAddress(args.accountId);
  // Their badge stops counting the space's channels.
  await forgetBadge(ctx, target);
  if (target === self) {
    const { member } = await requireSpaceRole(
      ctx,
      args.spaceId,
      self,
      "member",
    );
    if (member.role === "owner") fail("SPACE_OWNER_CANNOT_LEAVE");
    await ctx.db.delete(member._id);
    await scheduleLeave(ctx, args.spaceId, self);
    return null;
  }
  const { access, roles, space } = await requirePermission(
    ctx,
    args.spaceId,
    self,
    "removeMembers",
  );
  const removed = await getSpaceMember(ctx, args.spaceId, target);
  if (removed === null) return null;
  if (removed.role === "owner") fail("SPACE_OWNER_CANNOT_LEAVE");
  if (memberAccess(space, removed, roles).rank <= access.rank) {
    fail("SPACE_MEMBER_RANKS_ABOVE");
  }
  await ctx.db.delete(removed._id);
  await noteRemoval(ctx, args.spaceId, target);
  await scheduleLeave(ctx, args.spaceId, removed.accountId);
  return null;
}

export async function createChannel(
  ctx: MutationCtx,
  self: string,
  args: Args<"createChannel">,
) {
  await requirePermission(ctx, args.spaceId, self, "manageChannels");
  const conversationId = newId("channel", self, args.conversationId);
  const existing = await getConversation(ctx, conversationId);
  if (
    isRetriedCreate(
      existing,
      self,
      ({ kind, spaceId }) => kind === "channel" && spaceId === args.spaceId,
    )
  ) {
    return { conversationId };
  }
  // The last by position (from before positions, none counts as 0).
  const last = await ctx.db
    .query("conversations")
    .withIndex("by_space_position", (index) =>
      index.eq("spaceId", args.spaceId),
    )
    .order("desc")
    .first();
  // New channels stay out of new members' Inboxes, muted, unless asked;
  // the setting is stored so it holds for older apps too.
  const joinShowsInInbox = args.joinShowsInInbox === true;
  if (joinShowsInInbox) await requireInboxRoom(ctx, args.spaceId);
  await ctx.db.insert("conversations", {
    conversationId,
    createdBy: self,
    joinMuted: args.joinMuted ?? true,
    joinShowsInInbox,
    kind: "channel",
    name: normalizeChannelName(args.name),
    ...pictureChange("photoUrl", args.photoUrl),
    position: (last?.position ?? -1) + 1,
    spaceId: args.spaceId,
    updatedAt: Date.now(),
  });
  await scheduleChannelEntries(ctx, conversationId);
  return { conversationId };
}

export async function renameChannel(
  ctx: MutationCtx,
  self: string,
  args: Args<"renameChannel">,
) {
  const channel = await requireChannelManager(ctx, args.conversationId, self);
  await ctx.db.patch(channel._id, { name: normalizeChannelName(args.name) });
  return null;
}

/** Pins a channel to its space's page, up to `MAX_PINNED_CHANNELS`. */
export async function pinChannel(
  ctx: MutationCtx,
  self: string,
  args: Args<"pinChannel">,
) {
  const channel = await requireChannelManager(ctx, args.conversationId, self);
  if ((channel.pinned === true) === args.pinned) return null;
  if (args.pinned) {
    const pinned = await ctx.db
      .query("conversations")
      .withIndex("by_space_pinned", (index) =>
        index.eq("spaceId", channel.spaceId).eq("pinned", true),
      )
      .take(MAX_PINNED_CHANNELS);
    if (pinned.length >= MAX_PINNED_CHANNELS) fail("TOO_MANY_PINNED");
  }
  await ctx.db.patch(channel._id, { pinned: args.pinned ? true : undefined });
  return null;
}

export async function deleteChannel(
  ctx: MutationCtx,
  self: string,
  args: Args<"deleteChannel">,
) {
  const channel = await requireChannelManager(ctx, args.conversationId, self);
  const { conversationId } = channel;
  const messages = await ctx.db
    .query("messages")
    .withIndex("by_conversation_sent", (index) =>
      index.eq("conversationId", conversationId),
    )
    .collect();
  const members = await ctx.db
    .query("members")
    .withIndex("by_conversation_account", (index) =>
      index.eq("conversationId", conversationId),
    )
    .collect();
  for (const row of [...messages, ...members]) await ctx.db.delete(row._id);
  await deleteThreads(ctx, conversationId);
  await ctx.db.delete(channel._id);
  await scheduleForget(ctx, conversationId);
  return null;
}
