import type { OperationArgs } from "@decentralized-convex/plugin";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { fail, getConversation } from "./model.ts";
import { requireChannelPermission } from "./spacePermissions.ts";

// The order of a space's channels: each has a `position`, and a channel
// moved between two others takes one halfway between theirs, so a move
// writes one channel however many the space has. When there's no room
// between them, the whole space is numbered again.

type Args = OperationArgs<
  (typeof messagesProtocol)["mutations"]["moveChannel"]
>;

function channelsOf(ctx: MutationCtx, spaceId: string) {
  return ctx.db
    .query("conversations")
    .withIndex("by_space_position", (index) => index.eq("spaceId", spaceId));
}

/** Numbers a space's channels 0, 1, 2…, with `channel` after `after`. */
async function renumber(
  ctx: MutationCtx,
  channel: Doc<"conversations">,
  spaceId: string,
  after: string | null,
) {
  const others = (await channelsOf(ctx, spaceId).collect())
    .filter((each) => each._id !== channel._id)
    // As `channelPage` lists them.
    .sort(
      (left, right) =>
        (left.position ?? 0) - (right.position ?? 0) ||
        (left.name ?? "").localeCompare(right.name ?? ""),
    );
  const index = others.findIndex((each) => each.conversationId === after) + 1;
  const ordered = [...others.slice(0, index), channel, ...others.slice(index)];
  for (const [position, each] of ordered.entries()) {
    if (each.position !== position) await ctx.db.patch(each._id, { position });
  }
}

/** A position between two channels' (absent: an end); null without room. */
function between(low: number | undefined, high: number | undefined) {
  if (low === undefined) return high === undefined ? 0 : high - 1;
  if (high === undefined) return low + 1;
  const middle = (low + high) / 2;
  return middle > low && middle < high ? middle : null;
}

/** Whether a channel is from before positions, with none to go by. */
function unplaced(channel: Doc<"conversations"> | null | undefined) {
  return channel != null && channel.position === undefined;
}

/**
 * The position for `channel` just after `previous`, or first without
 * one; null when the channels have to be numbered again first.
 */
async function positionAfter(
  ctx: MutationCtx,
  channel: Doc<"conversations">,
  spaceId: string,
  previous: Doc<"conversations"> | null,
) {
  if (unplaced(previous)) return null;
  // The first after that place, besides the two themselves. One at the
  // same position counts: it leaves no room.
  const nearest = await ctx.db
    .query("conversations")
    .withIndex("by_space_position", (index) => {
      const scoped = index.eq("spaceId", spaceId);
      return previous?.position === undefined
        ? scoped
        : scoped.gte("position", previous.position);
    })
    .take(3);
  const next = nearest.find(
    (each) => each._id !== channel._id && each._id !== previous?._id,
  );
  return unplaced(next) ? null : between(previous?.position, next?.position);
}

/**
 * Moves a channel in its space's list to just after `after`, or first
 * (`manageChannels`).
 */
export async function moveChannel(ctx: MutationCtx, self: string, args: Args) {
  const { after, conversationId } = args;
  const channel = await requireChannelPermission(
    ctx,
    await getConversation(ctx, conversationId),
    self,
    "manageChannels",
  );
  const { spaceId } = channel;
  if (spaceId === undefined || after === conversationId) return null;
  const previous = after === null ? null : await getConversation(ctx, after);
  if (after !== null && previous?.spaceId !== spaceId) {
    fail("CHANNEL_NOT_FOUND");
  }
  const position = await positionAfter(ctx, channel, spaceId, previous);
  if (position === null) await renumber(ctx, channel, spaceId, after);
  else await ctx.db.patch(channel._id, { position });
  return null;
}
