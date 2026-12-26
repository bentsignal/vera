import type { OperationArgs, QueryRequest } from "@decentralized-convex/plugin";
import type { OperationHandlerContext } from "@decentralized-convex/server";
import { queryResult } from "@decentralized-convex/server";

import type { Doc, Id } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";
import type { ConversationAccess } from "./model.ts";
import type {
  ActivityConversation,
  Message,
  messagesProtocol,
} from "./protocol.ts";
import type { Position } from "./searchMerge.ts";
import { conversationDescriber } from "./activityScope.ts";
import { isFilled } from "./inboxFill.ts";
import { everyAccess } from "./inboxPages.ts";
import { profiles } from "./includes.ts";
import {
  fail,
  findAccess,
  requireAccess,
  requireAccountId,
  toMessage,
} from "./model.ts";
import { readNewestFirst } from "./searchMerge.ts";
import { SEARCH_PAGE_SIZE } from "./searchShapes.ts";
import { lookupWord, saysAll, searchWords } from "./searchWords.ts";
import { spaceReads } from "./spaceReads.ts";

// Searching the messages this PDS stores, in the conversations the caller
// can read now: those they're in, and the channels of spaces they belong
// to. Someone who left a group or was removed from a space can't read it,
// so it isn't searched. Messages are looked up in the word index
// (messageWords.ts), every conversation's newest first (searchMerge.ts),
// and checked for every word. Each PDS stores its own accounts' messages, so a
// conversation with members on other servers finds only this server's
// side of it; asking other servers too waits on contacts and their
// copies of who's in each conversation (see .plans/message-search.md).

type Queries = (typeof messagesProtocol)["queries"];

/** Index rows a search checks before it stops, to continue from `next`. */
const MOST_CHECKED = 2_000;
/** Rows checked at once, at least. */
const LEAST_BATCH = 25;

function positionOf(cursor: string | undefined): Position | null {
  if (cursor === undefined) return null;
  try {
    const parsed: unknown = JSON.parse(cursor);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "before" in parsed &&
      typeof parsed.before === "number" &&
      "read" in parsed &&
      Array.isArray(parsed.read) &&
      parsed.read.every((each) => typeof each === "string")
    ) {
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- Checked above; message IDs are strings.
      return { before: parsed.before, read: parsed.read as Id<"messages">[] };
    }
  } catch {
    // Falls through to the error below.
  }
  return fail("INVALID_CURSOR");
}

/**
 * The conversations a search looks through: the one asked for, or every
 * one the caller's inbox lists, hidden ones too. Access is checked again
 * for each conversation a match is found in.
 */
async function searchedConversations(
  ctx: QueryCtx,
  self: string,
  conversationId: string | undefined,
  known: Map<string, Promise<ConversationAccess | null>>,
  spaces: ReturnType<typeof spaceReads>,
) {
  if (conversationId !== undefined) {
    known.set(
      conversationId,
      Promise.resolve(await requireAccess(ctx, conversationId, self)),
    );
    return [conversationId];
  }
  if (!(await isFilled(ctx))) {
    const every = await everyAccess(ctx, self, true, spaces);
    for (const access of every) {
      known.set(access.conversation.conversationId, Promise.resolve(access));
    }
    return [...known.keys()];
  }
  const rows = await ctx.db
    .query("inboxEntries")
    .withIndex("by_account_conversation", (index) =>
      index.eq("accountId", self),
    )
    .collect();
  return rows.map(({ conversationId }) => conversationId);
}

/**
 * Messages that say every word of `text`, newest first, a page at a
 * time (see the protocol).
 */
export async function searchMessages(
  ctx: QueryCtx,
  self: string,
  args: OperationArgs<Queries["searchMessages"]>,
) {
  const words = searchWords(args.text);
  if (words.length === 0)
    return { conversations: [], messages: [], next: null };
  const from = positionOf(args.cursor);
  const spaces = spaceReads(ctx);
  const known = new Map<string, Promise<ConversationAccess | null>>();
  const conversationIds = await searchedConversations(
    ctx,
    self,
    args.conversationId,
    known,
    spaces,
  );
  function accessTo(conversationId: string) {
    let access = known.get(conversationId);
    if (access === undefined) {
      access = findAccess(ctx, conversationId, self, spaces);
      known.set(conversationId, access);
    }
    return access;
  }
  const messages: Doc<"messages">[] = [];
  const shown = new Map<string, Doc<"conversations">>();
  let checked = 0;
  const stopped = await readNewestFirst(
    ctx,
    { conversationIds, from, word: lookupWord(words) },
    async (rows) => {
      checked += rows.length;
      const found = await Promise.all(
        rows.map(async (row) => {
          const [message, access] = await Promise.all([
            ctx.db.get(row.message),
            accessTo(row.conversationId),
          ]);
          if (access === null || message === null) return null;
          // A deleted message kept for its thread has no rows; checked anyway.
          if (message.deletedAt !== undefined) return null;
          if (!saysAll(message.body, words)) return null;
          shown.set(row.conversationId, access.conversation);
          return message;
        }),
      );
      for (const message of found) if (message !== null) messages.push(message);
      if (messages.length >= SEARCH_PAGE_SIZE || checked >= MOST_CHECKED) {
        return "stop";
      }
      return Math.max(SEARCH_PAGE_SIZE - messages.length, LEAST_BATCH);
    },
  );
  const describe = conversationDescriber(ctx, spaces);
  return {
    conversations: await Promise.all([...shown.values()].map(describe)),
    messages: messages.map(toMessage),
    next: stopped === null ? null : JSON.stringify(stopped),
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
