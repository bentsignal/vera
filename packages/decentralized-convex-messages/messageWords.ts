import { v } from "convex/values";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx } from "./_generated/server.js";
import { internal } from "./_generated/api.js";
import { internalMutation } from "./_generated/server.js";
import { wordStarts } from "./searchWords.ts";

// The word index message search reads (search.ts): a row for each start
// of each word a message says (`wordStarts`), by conversation, word start,
// and time. A search reads only the conversations its searcher can read,
// newest first, so it costs what it reads rather than the size of every
// message on the server. Rows are written with the message, changed when
// it's edited, and removed when it's deleted.

/** Messages a backfill run indexes before continuing in the next. */
const BACKFILL_BATCH = 100;
/** Rows a conversation's sweep removes per run. */
const SWEEP_BATCH = 1_000;
const BACKFILL_KEY = "messageWords";

type Indexed = Pick<
  Doc<"messages">,
  "_id" | "body" | "conversationId" | "deletedAt" | "sentAt"
>;

function startsOf(message: Indexed) {
  return message.deletedAt === undefined
    ? wordStarts(message.body)
    : new Set<string>();
}

async function addRows(
  ctx: MutationCtx,
  message: Indexed,
  starts: Iterable<string>,
) {
  for (const word of starts) {
    await ctx.db.insert("messageWords", {
      conversationId: message.conversationId,
      message: message._id,
      sentAt: message.sentAt,
      word,
    });
  }
}

async function removeRows(
  ctx: MutationCtx,
  message: Indexed,
  starts: Iterable<string>,
) {
  for (const word of starts) {
    const rows = await ctx.db
      .query("messageWords")
      .withIndex("by_conversation_word_sent", (index) =>
        index
          .eq("conversationId", message.conversationId)
          .eq("word", word)
          .eq("sentAt", message.sentAt),
      )
      .collect();
    for (const row of rows) {
      if (row.message === message._id) await ctx.db.delete(row._id);
    }
  }
}

/** Indexes a message just stored. */
export async function indexWords(ctx: MutationCtx, message: Indexed) {
  await addRows(ctx, message, startsOf(message));
}

/**
 * Replaces a message's rows for its new text (an edit), or removes them
 * (`after` null, or deleted). Every row is rewritten, so a message is
 * either fully indexed or not at all, which the backfill relies on.
 */
export async function reindexWords(
  ctx: MutationCtx,
  before: Indexed,
  after: Indexed | null,
) {
  await removeRows(ctx, before, startsOf(before));
  if (after !== null) await addRows(ctx, after, startsOf(after));
}

/**
 * Removes up to `limit` of a deleted conversation's rows; whether any
 * are left.
 */
export async function forgetWords(
  ctx: MutationCtx,
  conversationId: string,
  limit: number,
) {
  const rows = await ctx.db
    .query("messageWords")
    .withIndex("by_conversation_word_sent", (index) =>
      index.eq("conversationId", conversationId),
    )
    .take(limit);
  for (const row of rows) await ctx.db.delete(row._id);
  return rows.length === limit;
}

/** Removes a deleted conversation's rows soon, a batch at a time. */
export async function scheduleSweep(ctx: MutationCtx, conversationId: string) {
  await ctx.scheduler.runAfter(0, internal.messageWords.sweepWords, {
    conversationId,
  });
}

export const sweepWords = internalMutation({
  args: { conversationId: v.string() },
  handler: async (ctx, { conversationId }) => {
    if (await forgetWords(ctx, conversationId, SWEEP_BATCH)) {
      await ctx.scheduler.runAfter(0, internal.messageWords.sweepWords, {
        conversationId,
      });
    }
    return null;
  },
});

/** Whether a message has rows already: one indexed since this deployed. */
async function isIndexed(ctx: MutationCtx, message: Indexed) {
  const [word] = startsOf(message);
  if (word === undefined) return true;
  const rows = await ctx.db
    .query("messageWords")
    .withIndex("by_conversation_word_sent", (index) =>
      index
        .eq("conversationId", message.conversationId)
        .eq("word", word)
        .eq("sentAt", message.sentAt),
    )
    .collect();
  return rows.some((row) => row.message === message._id);
}

/**
 * Indexes every message from before the index, once. Started by the
 * first message numbered after this deploys (sequences.ts); a run at a
 * time, `BACKFILL_BATCH` messages each. Until it's done, searches find
 * older messages only as far as it has reached.
 */
export async function startWordsBackfill(ctx: MutationCtx) {
  const state = await ctx.db
    .query("sequencing")
    .withIndex("by_key", (index) => index.eq("key", BACKFILL_KEY))
    .unique();
  if (state !== null) return;
  await ctx.db.insert("sequencing", { done: false, key: BACKFILL_KEY });
  await ctx.scheduler.runAfter(0, internal.messageWords.backfillWords, {});
}

/** Indexes a batch of messages not indexed yet; the next batch's cursor. */
export async function backfillBatch(ctx: MutationCtx, cursor: string | null) {
  const page = await ctx.db
    .query("messages")
    .paginate({ cursor, numItems: BACKFILL_BATCH });
  for (const message of page.page) {
    if (!(await isIndexed(ctx, message))) await indexWords(ctx, message);
  }
  return page.isDone ? null : page.continueCursor;
}

export const backfillWords = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const next = await backfillBatch(ctx, cursor ?? null);
    if (next !== null) {
      await ctx.scheduler.runAfter(0, internal.messageWords.backfillWords, {
        cursor: next,
      });
      return null;
    }
    const state = await ctx.db
      .query("sequencing")
      .withIndex("by_key", (index) => index.eq("key", BACKFILL_KEY))
      .unique();
    if (state !== null) await ctx.db.patch(state._id, { done: true });
    return null;
  },
});
