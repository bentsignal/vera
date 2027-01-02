import type { OperationArgs } from "@decentralized-convex/plugin";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { fail, getConversation, getSpace, getSpaceMember } from "./model.ts";
import { MAX_SPACE_PINS } from "./protocol.ts";
import {
  requireChannelPermission,
  requirePermission,
} from "./spacePermissions.ts";

// The channels pinned in a space, in two lists that never change each
// other: the ones it pins for everyone, and the ones each member pins for
// themselves. A channel can be in both.

type Mutations = (typeof messagesProtocol)["mutations"];
type Args<Operation extends keyof Mutations> = OperationArgs<
  Mutations[Operation]
>;

/** The IDs in `order` first, as it has them, then the rest as given. */
function inOrder(ids: readonly string[], order: readonly string[] = []) {
  const known = new Set(ids);
  return [...new Set([...order.filter((id) => known.has(id)), ...ids])];
}

/** The channels a space pins for everyone, in its order. */
export async function spacePins(
  ctx: QueryCtx,
  space: Pick<Doc<"spaces">, "pinOrder" | "spaceId">,
) {
  const pinned = await ctx.db
    .query("conversations")
    .withIndex("by_space_pinned", (index) =>
      index.eq("spaceId", space.spaceId).eq("pinned", true),
    )
    .take(MAX_SPACE_PINS);
  const byId = new Map(pinned.map((each) => [each.conversationId, each]));
  return inOrder([...byId.keys()], space.pinOrder).flatMap(
    (id) => byId.get(id) ?? [],
  );
}

/**
 * The channels a member pinned for themselves, in their order, less
 * deleted ones: the first `size`, or all of them.
 */
export async function ownPins(
  ctx: QueryCtx,
  self: Doc<"spaceMembers">,
  size?: number,
) {
  const found = await Promise.all(
    (self.pinnedChannels ?? [])
      .slice(0, size)
      .map((id) => getConversation(ctx, id)),
  );
  return found.filter((channel) => channel !== null);
}

/** A channel's pins as a member has them (see `channel` in shapes.ts). */
export function channelPins(
  { conversationId, pinned }: Doc<"conversations">,
  self: Doc<"spaceMembers">,
) {
  return {
    ...(self.pinnedChannels?.includes(conversationId) ? { pinned: true } : {}),
    ...(pinned === true ? { pinnedForEveryone: true } : {}),
  };
}

async function idsOf(channels: Promise<readonly Doc<"conversations">[]>) {
  return (await channels).map((each) => each.conversationId);
}

/** Pins a channel for the caller alone, after their others, or unpins it. */
export async function pinChannel(
  ctx: MutationCtx,
  self: string,
  { conversationId, pinned }: Args<"pinChannel">,
) {
  const channel = await getConversation(ctx, conversationId);
  if (channel?.spaceId === undefined) fail("CHANNEL_NOT_FOUND");
  const member = await getSpaceMember(ctx, channel.spaceId, self);
  if (member === null) fail("SPACE_NOT_FOUND");
  const before = await idsOf(ownPins(ctx, member));
  if (before.includes(conversationId) === pinned) return null;
  await ctx.db.patch(member._id, {
    pinnedChannels: pinned
      ? [...before, conversationId]
      : before.filter((id) => id !== conversationId),
  });
  return null;
}

/**
 * Pins a channel for everyone in its space, after its others, or unpins it
 * (`manageChannels`).
 */
export async function pinChannelForEveryone(
  ctx: MutationCtx,
  self: string,
  args: Args<"pinChannelForEveryone">,
) {
  const channel = await requireChannelPermission(
    ctx,
    await getConversation(ctx, args.conversationId),
    self,
    "manageChannels",
  );
  const { conversationId, spaceId } = channel;
  if ((channel.pinned === true) === args.pinned || spaceId === undefined) {
    return null;
  }
  const space = await getSpace(ctx, spaceId);
  if (space === null) fail("SPACE_NOT_FOUND");
  const before = await idsOf(spacePins(ctx, space));
  if (args.pinned && before.length >= MAX_SPACE_PINS) fail("TOO_MANY_PINNED");
  await ctx.db.patch(space._id, {
    pinOrder: args.pinned
      ? [...before, conversationId]
      : before.filter((id) => id !== conversationId),
  });
  await ctx.db.patch(channel._id, { pinned: args.pinned ? true : undefined });
  return null;
}

/**
 * Puts the channels the caller pinned for themselves in the order given
 * (ones it leaves out go last).
 */
export async function orderPins(
  ctx: MutationCtx,
  self: string,
  args: Args<"orderPins">,
) {
  const member = await getSpaceMember(ctx, args.spaceId, self);
  if (member === null) fail("SPACE_NOT_FOUND");
  const ids = await idsOf(ownPins(ctx, member));
  await ctx.db.patch(member._id, {
    pinnedChannels: inOrder(ids, args.conversationIds),
  });
  return null;
}

/**
 * Puts the channels a space pins for everyone in the order given
 * (`manageChannels`; ones it leaves out go last).
 */
export async function orderPinsForEveryone(
  ctx: MutationCtx,
  self: string,
  args: Args<"orderPinsForEveryone">,
) {
  const { space } = await requirePermission(
    ctx,
    args.spaceId,
    self,
    "manageChannels",
  );
  const ids = await idsOf(spacePins(ctx, space));
  await ctx.db.patch(space._id, {
    pinOrder: inOrder(ids, args.conversationIds),
  });
  return null;
}
