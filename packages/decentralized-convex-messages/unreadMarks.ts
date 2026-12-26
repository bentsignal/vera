import type { OperationArgs } from "@decentralized-convex/plugin";

import type { MutationCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { requireAccess } from "./model.ts";
import { forgetBadge } from "./pushBadges.ts";
import { setMarkedUnread } from "./readStates.ts";
import { threadMember } from "./threads.ts";

// Marking a conversation or a thread unread: a flag beside the caller's
// place in it, which reading it or sending in it clears (`markReadUpTo`,
// `markThreadRead`, `addReply`).

type Mutations = (typeof messagesProtocol)["mutations"];

/** Marks a conversation unread until the caller next reads it. */
export async function markUnread(
  ctx: MutationCtx,
  self: string,
  args: OperationArgs<Mutations["markUnread"]>,
) {
  await forgetBadge(ctx, self);
  const access = await requireAccess(ctx, args.conversationId, self);
  await setMarkedUnread(ctx, access, self);
  return null;
}

/** Marks a thread the caller is in unread until they next read it. */
export async function markThreadUnread(
  ctx: MutationCtx,
  self: string,
  args: OperationArgs<Mutations["markThreadUnread"]>,
) {
  await forgetBadge(ctx, self);
  await requireAccess(ctx, args.conversationId, self);
  const member = await threadMember(ctx, args.threadId, self);
  if (member !== null && member.markedUnread !== true) {
    await ctx.db.patch(member._id, { markedUnread: true });
  }
  return null;
}
