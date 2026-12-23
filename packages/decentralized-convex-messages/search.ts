import type { OperationArgs, QueryRequest } from "@decentralized-convex/plugin";
import type { OperationHandlerContext } from "@decentralized-convex/server";
import { queryResult } from "@decentralized-convex/server";

import type { Doc } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";
import type { ConversationAccess } from "./model.ts";
import type {
  ActivityConversation,
  Message,
  messagesProtocol,
} from "./protocol.ts";
import { conversationDescriber } from "./activityScope.ts";
import { recentAccess } from "./inboxPages.ts";
import { profiles } from "./includes.ts";
import { requireAccess, requireAccountId, toMessage } from "./model.ts";
import {
  MAX_SEARCH_RESULTS,
  MAX_SEARCHED_CONVERSATIONS,
} from "./searchShapes.ts";
import { saysAll, searchWords } from "./searchWords.ts";
import { spaceReads } from "./spaceReads.ts";

// Searching the messages this PDS stores, in the conversations the caller
// can read now: those they're in, and the channels of spaces they belong
// to. Someone who left a group or was removed from a space can't read it,
// so it isn't searched. Each PDS stores its own accounts' messages, so a
// conversation with members on other servers finds only this server's
// side of it; asking other servers too waits on contacts and their
// copies of who's in each conversation (see .plans/message-search.md).

type Queries = (typeof messagesProtocol)["queries"];

/** Candidates read from each conversation, best matches first. */
const CANDIDATES_EACH = 16;
/** Candidates read when searching one conversation. */
const CANDIDATES_ONE = 128;

/** The best matches for `words` in one conversation that say them all. */
async function matchesIn(
  ctx: QueryCtx,
  conversationId: string,
  words: readonly string[],
  candidates: number,
) {
  const found = await ctx.db
    .query("messages")
    .withSearchIndex("search_body", (search) =>
      search
        .search("body", words.join(" "))
        .eq("conversationId", conversationId),
    )
    .take(candidates);
  // A deleted message kept for its thread has no text; checked anyway.
  return found.filter(
    (message) =>
      message.deletedAt === undefined && saysAll(message.body, words),
  );
}

async function accessToSearch(
  ctx: QueryCtx,
  self: string,
  conversationId: string | undefined,
  spaces: ReturnType<typeof spaceReads>,
): Promise<readonly ConversationAccess[]> {
  if (conversationId !== undefined) {
    return [await requireAccess(ctx, conversationId, self)];
  }
  return recentAccess(
    ctx,
    self,
    { hidden: true, limit: MAX_SEARCHED_CONVERSATIONS, since: 0 },
    spaces,
  );
}

/** Messages that say every word of `text`, newest first (see the protocol). */
export async function searchMessages(
  ctx: QueryCtx,
  self: string,
  args: OperationArgs<Queries["searchMessages"]>,
) {
  const words = searchWords(args.text);
  if (words.length === 0) return { conversations: [], messages: [] };
  const spaces = spaceReads(ctx);
  const access = await accessToSearch(ctx, self, args.conversationId, spaces);
  const candidates =
    args.conversationId === undefined ? CANDIDATES_EACH : CANDIDATES_ONE;
  const found = await Promise.all(
    access.map(({ conversation }) =>
      matchesIn(ctx, conversation.conversationId, words, candidates),
    ),
  );
  const messages = found
    .flat()
    .sort((left, right) => right.sentAt - left.sentAt)
    .slice(0, MAX_SEARCH_RESULTS);
  const byId = new Map(
    access.map(({ conversation }) => [
      conversation.conversationId,
      conversation,
    ]),
  );
  const shown = new Map<string, Doc<"conversations">>();
  for (const { conversationId } of messages) {
    const conversation = byId.get(conversationId);
    if (conversation !== undefined) shown.set(conversationId, conversation);
  }
  const describe = conversationDescriber(ctx, spaces);
  return {
    conversations: await Promise.all([...shown.values()].map(describe)),
    messages: messages.map(toMessage),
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
    const found = await searchMessages(ctx, self, args);
    return queryResult(found, { include: searchIncludes(self, found) });
  },
};
