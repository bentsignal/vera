import type { OperationArgs } from "@decentralized-convex/plugin";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { fail, getConversation, getSpaceMember } from "./model.ts";
import { MAX_PINNED_CHANNELS } from "./protocol.ts";
import { requireChannelPermission } from "./spacePermissions.ts";

// The channels pinned to a space's page. The space pins some for
// everyone, and each member adds their own and takes the space's off
// their own page. A page shows the member's own first, then the space's.

type Mutations = (typeof messagesProtocol)["mutations"];
type Args<Operation extends keyof Mutations> = OperationArgs<
  Mutations[Operation]
>;

/** The channels a space pins for everyone, by position. */
function pinnedForEveryone(ctx: QueryCtx, spaceId: string) {
  return ctx.db
    .query("conversations")
    .withIndex("by_space_pinned", (index) =>
      index.eq("spaceId", spaceId).eq("pinned", true),
    )
    .take(MAX_PINNED_CHANNELS);
}

/** The channels a member pinned, in the order pinned, less deleted ones. */
async function ownPins(ctx: QueryCtx, self: Doc<"spaceMembers">) {
  const found = await Promise.all(
    (self.pinnedChannels ?? []).map((id) => getConversation(ctx, id)),
  );
  return found.filter((channel) => channel !== null);
}

/** The channels on a member's page: their own pins, then the space's. */
export async function pagePins(ctx: QueryCtx, self: Doc<"spaceMembers">) {
  const [own, shared] = await Promise.all([
    ownPins(ctx, self),
    pinnedForEveryone(ctx, self.spaceId),
  ]);
  return [
    ...own,
    ...shared.filter((channel) => {
      const pins = channelPins(channel, self);
      return pins.pinned === true && pins.pinnedByCaller !== true;
    }),
  ];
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

/**
 * Puts a channel on the caller's own page of its space, or takes it off.
 * One the space pins comes back to its place among the space's.
 */
export async function pinChannel(
  ctx: MutationCtx,
  self: string,
  args: Args<"pinChannel">,
) {
  const channel = await getConversation(ctx, args.conversationId);
  if (channel?.spaceId === undefined) fail("CHANNEL_NOT_FOUND");
  const member = await getSpaceMember(ctx, channel.spaceId, self);
  if (member === null) fail("CHANNEL_NOT_FOUND");
  const { conversationId } = channel;
  if ((channelPins(channel, member).pinned === true) === args.pinned) {
    return null;
  }
  if (!args.pinned) {
    // Only what the space still pins needs remembering as taken off.
    const shared = await pinnedForEveryone(ctx, channel.spaceId);
    const removed = shared
      .map((item) => item.conversationId)
      .filter(
        (id) => id === conversationId || member.unpinnedChannels?.includes(id),
      );
    await ctx.db.patch(member._id, {
      pinnedChannels: without(member.pinnedChannels, conversationId),
      unpinnedChannels: removed.length === 0 ? undefined : removed,
    });
    return null;
  }
  const unpinnedChannels = without(member.unpinnedChannels, conversationId);
  if (channel.pinned === true) {
    await ctx.db.patch(member._id, { unpinnedChannels });
    return null;
  }
  const own = await ownPins(ctx, member);
  if (own.length >= MAX_PINNED_CHANNELS) fail("TOO_MANY_PINNED");
  await ctx.db.patch(member._id, {
    pinnedChannels: [...own.map((item) => item.conversationId), conversationId],
    unpinnedChannels,
  });
  return null;
}

/**
 * Pins a channel to everyone's page of its space, or takes it off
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
  if ((channel.pinned === true) === args.pinned) return null;
  if (args.pinned && channel.spaceId !== undefined) {
    const pinned = await pinnedForEveryone(ctx, channel.spaceId);
    if (pinned.length >= MAX_PINNED_CHANNELS) fail("TOO_MANY_PINNED");
    const member = await getSpaceMember(ctx, channel.spaceId, self);
    if (member?.unpinnedChannels?.includes(channel.conversationId)) {
      await ctx.db.patch(member._id, {
        unpinnedChannels: without(
          member.unpinnedChannels,
          channel.conversationId,
        ),
      });
    }
  }
  await ctx.db.patch(channel._id, { pinned: args.pinned ? true : undefined });
  return null;
}
