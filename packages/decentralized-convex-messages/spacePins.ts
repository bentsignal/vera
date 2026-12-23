import type { OperationArgs } from "@decentralized-convex/plugin";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { fail, getConversation, getSpace, getSpaceMember } from "./model.ts";
import { MAX_PINNED_CHANNELS } from "./protocol.ts";
import {
  requireChannelPermission,
  requirePermission,
} from "./spacePermissions.ts";

// The channels pinned to a space's page. The space pins some for
// everyone, and each member adds their own and takes the space's off
// their own page. A page shows the member's own first, then the space's,
// unless they've put it in another order.

type Mutations = (typeof messagesProtocol)["mutations"];
type Args<Operation extends keyof Mutations> = OperationArgs<
  Mutations[Operation]
>;

/** The channels in `order` first, as it has them, then the rest as given. */
function inOrder(
  channels: readonly Doc<"conversations">[],
  order: readonly string[] | undefined,
) {
  const listed = new Set(order);
  const byId = new Map(channels.map((each) => [each.conversationId, each]));
  return [
    ...[...listed].flatMap((id) => byId.get(id) ?? []),
    ...channels.filter((each) => !listed.has(each.conversationId)),
  ];
}

function idsOf(channels: readonly Doc<"conversations">[]) {
  return channels.map((each) => each.conversationId);
}

/** The channels a space pins for everyone, in its order. */
async function sharedPins(
  ctx: QueryCtx,
  space: Pick<Doc<"spaces">, "pinOrder" | "spaceId">,
) {
  const pinned = await ctx.db
    .query("conversations")
    .withIndex("by_space_pinned", (index) =>
      index.eq("spaceId", space.spaceId).eq("pinned", true),
    )
    .take(MAX_PINNED_CHANNELS);
  return inOrder(pinned, space.pinOrder);
}

/** The channels a member pinned, in the order pinned, less deleted ones. */
async function ownPins(ctx: QueryCtx, self: Doc<"spaceMembers">) {
  const found = await Promise.all(
    (self.pinnedChannels ?? []).map((id) => getConversation(ctx, id)),
  );
  return found.filter((channel) => channel !== null);
}

/**
 * The channels on a member's page, their own pins, then the space's,
 * unless they've changed the order; and those the space pins (`shared`).
 */
export async function pagePins(
  ctx: QueryCtx,
  space: Pick<Doc<"spaces">, "pinOrder" | "spaceId">,
  self: Doc<"spaceMembers">,
) {
  const [own, shared] = await Promise.all([
    ownPins(ctx, self),
    sharedPins(ctx, space),
  ]);
  const kept = shared.filter((channel) => {
    const pins = channelPins(channel, self);
    return pins.pinned === true && pins.pinnedByCaller !== true;
  });
  return { page: inOrder([...own, ...kept], self.pinOrder), shared };
}

/** A channel's pins as a member has them (see `channel` in shapes.ts). */
export function channelPins(
  { conversationId, pinned }: Doc<"conversations">,
  self: Doc<"spaceMembers">,
) {
  const own = self.pinnedChannels?.includes(conversationId) === true;
  const shared = pinned === true;
  const removed = self.unpinnedChannels?.includes(conversationId) === true;
  return {
    ...(own || (shared && !removed) ? { pinned: true } : {}),
    ...(own ? { pinnedByCaller: true } : {}),
    ...(shared ? { pinnedForEveryone: true } : {}),
  };
}

function without(ids: readonly string[] | undefined, id: string) {
  const rest = (ids ?? []).filter((item) => item !== id);
  return rest.length === 0 ? undefined : rest;
}

/** The caller's row in a channel's space, and the space. */
async function requireMember(ctx: QueryCtx, spaceId: string, self: string) {
  const [member, space] = await Promise.all([
    getSpaceMember(ctx, spaceId, self),
    getSpace(ctx, spaceId),
  ]);
  if (member === null || space === null) fail("SPACE_NOT_FOUND");
  return { member, space };
}

/**
 * Puts a channel on the caller's own page of its space, or takes it off.
 * Theirs goes after their other pins; one the space pins goes back among
 * the space's, or last once they've changed the order.
 */
export async function pinChannel(
  ctx: MutationCtx,
  self: string,
  args: Args<"pinChannel">,
) {
  const channel = await getConversation(ctx, args.conversationId);
  if (channel?.spaceId === undefined) fail("CHANNEL_NOT_FOUND");
  const { member, space } = await requireMember(ctx, channel.spaceId, self);
  const { conversationId } = channel;
  if ((channelPins(channel, member).pinned === true) === args.pinned) {
    return null;
  }
  const { page, shared } = await pagePins(ctx, space, member);
  if (!args.pinned) {
    // Only what the space still pins needs remembering as taken off.
    const removed = idsOf(shared).filter(
      (id) => id === conversationId || member.unpinnedChannels?.includes(id),
    );
    await ctx.db.patch(member._id, {
      pinnedChannels: without(member.pinnedChannels, conversationId),
      pinOrder: without(member.pinOrder, conversationId),
      unpinnedChannels: removed.length === 0 ? undefined : removed,
    });
    return null;
  }
  const unpinnedChannels = without(member.unpinnedChannels, conversationId);
  if (channel.pinned === true) {
    await ctx.db.patch(member._id, { unpinnedChannels });
    return null;
  }
  const ids = idsOf(page);
  const own = (member.pinnedChannels ?? []).filter((id) => ids.includes(id));
  if (own.length >= MAX_PINNED_CHANNELS) fail("TOO_MANY_PINNED");
  const end = Math.max(-1, ...own.map((id) => ids.indexOf(id))) + 1;
  await ctx.db.patch(member._id, {
    pinnedChannels: [...own, conversationId],
    ...(member.pinOrder === undefined
      ? {}
      : {
          pinOrder: [...ids.slice(0, end), conversationId, ...ids.slice(end)],
        }),
    unpinnedChannels,
  });
  return null;
}

/**
 * Pins a channel to everyone's page of its space, last, or takes it off
 * (`manageChannels`). It comes back to the caller's own page if they had
 * taken it off, and stays on the pages of people who pinned it themselves.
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
  const { member, space } = await requireMember(ctx, spaceId, self);
  if (!args.pinned) {
    await ctx.db.patch(space._id, {
      pinOrder: without(space.pinOrder, conversationId),
    });
    await ctx.db.patch(channel._id, { pinned: undefined });
    return null;
  }
  const pinned = await sharedPins(ctx, space);
  if (pinned.length >= MAX_PINNED_CHANNELS) fail("TOO_MANY_PINNED");
  await ctx.db.patch(space._id, {
    pinOrder: [...idsOf(pinned), conversationId],
  });
  if (member.unpinnedChannels?.includes(conversationId)) {
    await ctx.db.patch(member._id, {
      unpinnedChannels: without(member.unpinnedChannels, conversationId),
    });
  }
  await ctx.db.patch(channel._id, { pinned: true });
  return null;
}

/**
 * Puts the channels on the caller's own page of a space in the order
 * given (ones it leaves out go last). An order that's their own pins,
 * then the space's, keeps following the space's order.
 */
export async function orderPins(
  ctx: MutationCtx,
  self: string,
  args: Args<"orderPins">,
) {
  const { member, space } = await requireMember(ctx, args.spaceId, self);
  const { page, shared } = await pagePins(ctx, space, member);
  const ids = idsOf(inOrder(page, args.conversationIds));
  const own = ids.filter((id) => member.pinnedChannels?.includes(id));
  const usual = [
    ...own,
    ...idsOf(shared).filter((id) => ids.includes(id) && !own.includes(id)),
  ];
  await ctx.db.patch(member._id, {
    pinnedChannels: own.length === 0 ? undefined : own,
    pinOrder: ids.every((id, index) => id === usual[index]) ? undefined : ids,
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
  const pinned = await sharedPins(ctx, space);
  await ctx.db.patch(space._id, {
    pinOrder: idsOf(inOrder(pinned, args.conversationIds)),
  });
  return null;
}
