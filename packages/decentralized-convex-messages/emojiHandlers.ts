import type { OperationArgs } from "@decentralized-convex/plugin";
import type { OperationHandlerContext } from "@decentralized-convex/server";

import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import * as customEmoji from "./customEmoji.ts";
import { isVisitor, requireAccountId } from "./model.ts";
import * as quick from "./quickReactions.ts";

// The dispatcher's handlers for emoji: custom emoji sets and quick
// reactions, each the caller's own.

type Operations = (typeof messagesProtocol)["mutations"] &
  (typeof messagesProtocol)["queries"];
type Request<Operation extends keyof Operations> = OperationHandlerContext<
  OperationArgs<Operations[Operation]>
>;

export const emojiMutations = {
  addCustomEmoji: (
    ctx: MutationCtx,
    { args, identity }: Request<"addCustomEmoji">,
  ) =>
    customEmoji.addCustomEmoji(ctx, requireAccountId(identity), args, {
      visitor: isVisitor(identity),
    }),
  removeCustomEmoji: (
    ctx: MutationCtx,
    { args, identity }: Request<"removeCustomEmoji">,
  ) => customEmoji.removeCustomEmoji(ctx, requireAccountId(identity), args),
  setQuickReactions: (
    ctx: MutationCtx,
    { args, identity }: Request<"setQuickReactions">,
  ) => quick.setQuickReactions(ctx, requireAccountId(identity), args),
};

export const emojiQueries = {
  customEmoji: (ctx: QueryCtx, { args, identity }: Request<"customEmoji">) =>
    customEmoji.customEmoji(ctx, requireAccountId(identity), args),
  quickReactions: (ctx: QueryCtx, { identity }: Request<"quickReactions">) =>
    quick.quickReactions(ctx, requireAccountId(identity)),
};
