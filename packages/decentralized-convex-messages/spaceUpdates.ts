import type { OperationArgs } from "@decentralized-convex/plugin";

import type { MutationCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { validEmojiUrl } from "./customEmojiNames.ts";
import { requireInboxRoom } from "./joinDefaults.ts";
import { fail, getConversation, normalizeName } from "./model.ts";
import { channelName } from "./naming.ts";
import {
  requireChannelPermission,
  requirePermission,
} from "./spacePermissions.ts";

// Changing a space's name and pictures, and a channel's. The PDS router
// checks that a picture is in the host's own media before these run.

type Mutations = (typeof messagesProtocol)["mutations"];
type Args<Operation extends keyof Mutations> = OperationArgs<
  Mutations[Operation]
>;

/**
 * A picture change as stored: unchanged (absent), cleared (undefined
 * written), or a new address. Fails `INVALID_PICTURE` for anything but
 * an https address.
 */
export function pictureChange(
  field: "bannerUrl" | "photoUrl",
  value: string | null | undefined,
) {
  if (value === undefined) return {};
  if (value === null) return { [field]: undefined };
  if (!validEmojiUrl(value)) fail("INVALID_PICTURE");
  return { [field]: value };
}

export async function updateSpace(
  ctx: MutationCtx,
  self: string,
  args: Args<"updateSpace">,
) {
  const { space } = await requirePermission(
    ctx,
    args.spaceId,
    self,
    "editSpace",
  );
  await ctx.db.patch(space._id, {
    ...(args.name === undefined ? {} : { name: normalizeName(args.name) }),
    ...pictureChange("photoUrl", args.photoUrl),
    ...pictureChange("bannerUrl", args.bannerUrl),
  });
  return null;
}

export async function updateChannel(
  ctx: MutationCtx,
  self: string,
  args: Args<"updateChannel">,
) {
  const channel = await requireChannelPermission(
    ctx,
    await getConversation(ctx, args.conversationId),
    self,
    "manageChannels",
  );
  if (
    args.joinShowsInInbox === true &&
    channel.joinShowsInInbox === false &&
    channel.spaceId !== undefined
  ) {
    await requireInboxRoom(ctx, channel.spaceId, channel.conversationId);
  }
  await ctx.db.patch(channel._id, {
    ...(args.name === undefined
      ? {}
      : { name: normalizeName(channelName(args.name)) }),
    ...pictureChange("photoUrl", args.photoUrl),
    ...(args.joinShowsInInbox === undefined
      ? {}
      : { joinShowsInInbox: args.joinShowsInInbox }),
    ...(args.joinMuted === undefined ? {} : { joinMuted: args.joinMuted }),
  });
  return null;
}
