import type { OperationArgs, QueryRequest } from "@decentralized-convex/plugin";
import type { OperationHandlerContext } from "@decentralized-convex/server";
import { queryResult } from "@decentralized-convex/server";

import type { Doc } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";
import type {
  ActivityConversation,
  Message,
  messagesProtocol,
} from "./protocol.ts";
import { accessFinder, conversationDescriber } from "./activityScope.ts";
import { profiles } from "./includes.ts";
import { fail, isVisitor, requireAccountId, toMessage } from "./model.ts";
import { readNewestFirst } from "./searchMerge.ts";
import { searchScope } from "./searchScope.ts";
import { searchWords } from "./searchWords.ts";
import { spaceReads } from "./spaceReads.ts";

type Queries = (typeof messagesProtocol)["queries"];

export async function searchMessages(
  ctx: QueryCtx,
  self: string,
  args: OperationArgs<Queries["searchMessages"]>,
) {
  const words = searchWords(args.text);
  const { filters = {} } = args;
  const filtered = Object.values(filters).some(
    (value) => !Array.isArray(value) || value.length > 0,
  );
  if (!words.length && !filtered && !args.conversationId)
    return { conversations: [], messages: [], next: null };
  const spaces = spaceReads(ctx);
  const accessTo = accessFinder(ctx, self, spaces);
  const { ids, moreScopes } = await searchScope(
    ctx,
    self,
    args.conversationId,
    args.afterConversation,
  );
  const kind = filters.kind;
  const matching =
    kind === undefined
      ? ids
      : (
          await Promise.all(
            ids.map(async (id) =>
              (await accessTo(id))?.conversation.kind === kind ? id : null,
            ),
          )
        ).filter((id) => id !== null);
  const { rows, next } = await readNewestFirst(
    ctx,
    matching,
    words,
    args.cursor,
    filters,
  );
  const shown = new Map<string, Doc<"conversations">>();
  const found = await Promise.all(
    rows.map(async (row) => {
      const access = await accessTo(row.conversationId);
      if (!access) return null;
      const message = await ctx.db.get(row.message);
      if (
        !message ||
        message.deletedAt !== undefined ||
        message.conversationId !== row.conversationId
      )
        return null;
      shown.set(row.conversationId, access.conversation);
      return toMessage(message);
    }),
  );
  const describe = conversationDescriber(ctx, spaces);
  return {
    conversations: await Promise.all([...shown.values()].map(describe)),
    messages: found.filter((m) => m !== null),
    next,
    ...(moreScopes === undefined ? {} : { moreScopes }),
  };
}
/**
 * What a search's results show: each message's author, and the people a
 * direct conversation or an unnamed group is titled with.
 */
function searchIncludes(
  self: string,
  found: {
    readonly conversations: readonly ActivityConversation[];
    readonly messages: readonly Message[];
  },
): QueryRequest[] {
  return profiles([
    ...found.messages.map(({ authorId }) => authorId),
    ...found.conversations.flatMap(({ kind, members, name }) =>
      kind === "direct" || (kind === "group" && name === null)
        ? members.filter((member) => member !== self)
        : [],
    ),
  ]);
}

/** The dispatcher's handler for `searchMessages`. */
export const searchQueries = {
  searchMessages: async (
    ctx: QueryCtx,
    {
      args,
      identity,
    }: OperationHandlerContext<OperationArgs<Queries["searchMessages"]>>,
  ) => {
    const self = requireAccountId(identity);
    if (isVisitor(identity)) return fail("LOCAL_ACCOUNT_REQUIRED");
    const found = await searchMessages(ctx, self, args);
    return queryResult(found, { include: searchIncludes(self, found) });
  },
};
