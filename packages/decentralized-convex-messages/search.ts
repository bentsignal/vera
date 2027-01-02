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
import { saysAll, searchWords } from "./searchWords.ts";
import { spaceReads } from "./spaceReads.ts";

type Queries = (typeof messagesProtocol)["queries"];

// Candidates carry only opaque version IDs. Resolve them again under
// current membership so edits, deletes and removals invalidate a result.
async function relatedRows(
  ctx: QueryCtx,
  ids: string[],
  conversationId?: string,
) {
  if (ids.length > 32) return fail("INVALID_CURSOR");
  const entries = await Promise.all(
    ids.map(async (raw) => {
      const id = ctx.db.normalizeId("searchText", raw);
      return id === null ? null : ctx.db.get(id);
    }),
  );
  return entries.filter(
    (row): row is Doc<"searchText"> =>
      row?.vector !== undefined &&
      (conversationId === undefined || row.conversationId === conversationId),
  );
}

export async function searchMessages(
  ctx: QueryCtx,
  self: string,
  args: OperationArgs<Queries["searchMessages"]>,
) {
  const words = searchWords(args.text);
  if (words.length === 0)
    return { conversations: [], messages: [], next: null };
  const spaces = spaceReads(ctx);
  const accessTo = accessFinder(ctx, self, spaces);
  const { ids, moreScopes } =
    args.related === undefined
      ? await searchScope(
          ctx,
          self,
          args.conversationId,
          args.afterConversation,
        )
      : { ids: [], moreScopes: undefined };
  const { rows, next } =
    args.related === undefined
      ? await readNewestFirst(ctx, ids, words, args.cursor)
      : {
          rows: await relatedRows(ctx, args.related, args.conversationId),
          next: null,
        };
  const shown = new Map<string, Doc<"conversations">>();
  const found = await Promise.all(
    rows.map(async (row) => {
      if (args.related !== undefined && saysAll(row.terms, words)) return null;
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
