import type { OperationArgs } from "@decentralized-convex/plugin";
import type { OperationHandlerContext } from "@decentralized-convex/server";

import type { MutationCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { clearBadge } from "./badgeClear.ts";
import { markRead } from "./conversations.ts";
import { requireAccountId } from "./model.ts";
import { markThreadRead } from "./threads.ts";
import { markThreadUnread, markUnread } from "./unreadMarks.ts";

// The dispatcher's handlers for what the caller has read.

type Mutations = (typeof messagesProtocol)["mutations"];
type Request<Operation extends keyof Mutations> = OperationHandlerContext<
  OperationArgs<Mutations[Operation]>
>;

export const readMutations = {
  clearBadge: (ctx: MutationCtx, { identity }: Request<"clearBadge">) =>
    clearBadge(ctx, requireAccountId(identity)),
  markRead: (ctx: MutationCtx, { args, identity }: Request<"markRead">) =>
    markRead(ctx, requireAccountId(identity), args),
  markThreadRead: (
    ctx: MutationCtx,
    { args, identity }: Request<"markThreadRead">,
  ) => markThreadRead(ctx, requireAccountId(identity), args),
  markThreadUnread: (
    ctx: MutationCtx,
    { args, identity }: Request<"markThreadUnread">,
  ) => markThreadUnread(ctx, requireAccountId(identity), args),
  markUnread: (ctx: MutationCtx, { args, identity }: Request<"markUnread">) =>
    markUnread(ctx, requireAccountId(identity), args),
};
