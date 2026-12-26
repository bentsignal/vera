import type { OperationArgs } from "@decentralized-convex/plugin";
import type { OperationHandlerContext } from "@decentralized-convex/server";

import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { moveChannel } from "./channelOrder.ts";
import * as invites from "./invites.ts";
import { requireAccountId } from "./model.ts";
import { setOwnerOnlyAdmin } from "./spaceAdmins.ts";
import * as pins from "./spacePins.ts";
import * as spaceQueries from "./spaceQueries.ts";
import * as roles from "./spaceRoles.ts";
import * as updates from "./spaceUpdates.ts";

// The dispatcher's handlers for reading spaces, changing their roles, and
// pinning and ordering their channels.

type Operations = (typeof messagesProtocol)["mutations"] &
  (typeof messagesProtocol)["queries"];
type Request<Operation extends keyof Operations> = OperationHandlerContext<
  OperationArgs<Operations[Operation]>
>;

export const spaceMutationHandlers = {
  createSpaceRole: (
    ctx: MutationCtx,
    { args, identity }: Request<"createSpaceRole">,
  ) => roles.createSpaceRole(ctx, requireAccountId(identity), args),
  pinChannel: (ctx: MutationCtx, { args, identity }: Request<"pinChannel">) =>
    pins.pinChannel(ctx, requireAccountId(identity), args),
  pinChannelForEveryone: (
    ctx: MutationCtx,
    { args, identity }: Request<"pinChannelForEveryone">,
  ) => pins.pinChannelForEveryone(ctx, requireAccountId(identity), args),
  moveChannel: (ctx: MutationCtx, { args, identity }: Request<"moveChannel">) =>
    moveChannel(ctx, requireAccountId(identity), args),
  orderPins: (ctx: MutationCtx, { args, identity }: Request<"orderPins">) =>
    pins.orderPins(ctx, requireAccountId(identity), args),
  orderPinsForEveryone: (
    ctx: MutationCtx,
    { args, identity }: Request<"orderPinsForEveryone">,
  ) => pins.orderPinsForEveryone(ctx, requireAccountId(identity), args),
  deleteSpaceRole: (
    ctx: MutationCtx,
    { args, identity }: Request<"deleteSpaceRole">,
  ) => roles.deleteSpaceRole(ctx, requireAccountId(identity), args),
  setEveryonePermissions: (
    ctx: MutationCtx,
    { args, identity }: Request<"setEveryonePermissions">,
  ) => roles.setEveryonePermissions(ctx, requireAccountId(identity), args),
  setOwnerOnlyAdmin: (
    ctx: MutationCtx,
    { args, identity }: Request<"setOwnerOnlyAdmin">,
  ) => setOwnerOnlyAdmin(ctx, requireAccountId(identity), args),
  setSpaceMemberRole: (
    ctx: MutationCtx,
    { args, identity }: Request<"setSpaceMemberRole">,
  ) => roles.setSpaceMemberRole(ctx, requireAccountId(identity), args),
  updateChannel: (
    ctx: MutationCtx,
    { args, identity }: Request<"updateChannel">,
  ) => updates.updateChannel(ctx, requireAccountId(identity), args),
  updateSpace: (ctx: MutationCtx, { args, identity }: Request<"updateSpace">) =>
    updates.updateSpace(ctx, requireAccountId(identity), args),
  updateSpaceRole: (
    ctx: MutationCtx,
    { args, identity }: Request<"updateSpaceRole">,
  ) => roles.updateSpaceRole(ctx, requireAccountId(identity), args),
};

export const spaceQueryHandlers = {
  space: (ctx: QueryCtx, { args, identity }: Request<"space">) =>
    spaceQueries.space(ctx, requireAccountId(identity), args.spaceId),
  spaceChannels: (
    ctx: QueryCtx,
    { args, identity }: Request<"spaceChannels">,
  ) => spaceQueries.spaceChannels(ctx, requireAccountId(identity), args),
  spaceInviteLinkPreview: (
    ctx: QueryCtx,
    { args, identity }: Request<"spaceInviteLinkPreview">,
  ) =>
    invites.spaceInviteLinkPreview(ctx, requireAccountId(identity), args.code),
  spaceInviteLinks: (
    ctx: QueryCtx,
    { args, identity }: Request<"spaceInviteLinks">,
  ) => invites.spaceInviteLinks(ctx, requireAccountId(identity), args.spaceId),
  spaceInvites: (ctx: QueryCtx, { identity }: Request<"spaceInvites">) =>
    invites.spaceInvites(ctx, requireAccountId(identity)),
  spaceMembers: (ctx: QueryCtx, { args, identity }: Request<"spaceMembers">) =>
    spaceQueries.spaceMembers(ctx, requireAccountId(identity), args),
  spaceRoles: (ctx: QueryCtx, { args, identity }: Request<"spaceRoles">) =>
    roles.listSpaceRoles(ctx, requireAccountId(identity), args.spaceId),
  spaces: (ctx: QueryCtx, { identity }: Request<"spaces">) =>
    spaceQueries.spaces(ctx, requireAccountId(identity)),
};
