import type { OperationArgs } from "@decentralized-convex/plugin";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { internal } from "./_generated/api.js";
import { messageEmojiIn } from "./customEmojiNames.ts";
import { scheduleBump } from "./inboxOrder.ts";
import { cardsForMessage, GIVE_UP_AFTER_MS } from "./linkCache.ts";
import { previewedUrls } from "./links.ts";
import { recordMentions, validMentions } from "./mentions.ts";
import { indexWords } from "./messageWords.ts";
import { fail, requireAccess, toMessage } from "./model.ts";
import { startFetches } from "./previews.ts";
import { markReadUpTo } from "./readStates.ts";
import { scheduleNumbering } from "./sequences.ts";
import { addReply, replyTo } from "./threads.ts";
import { stopTyping } from "./typing.ts";
import { validateMessage } from "./validation.ts";

// Sending a message, or a reply in a thread, and who it @mentions.

type Args = OperationArgs<(typeof messagesProtocol)["mutations"]["send"]>;

/**
 * A new message's link cards: they start out from what was prefetched while
 * the message was typed, and the rest fill in as their fetches finish.
 */
export async function startLinkCards(
  ctx: MutationCtx,
  messageId: string,
  body: string,
  now: number,
  { fetchesLinks = true }: { fetchesLinks?: boolean } = {},
) {
  const links = previewedUrls(body);
  if (links.length === 0) return undefined;
  const { cards, toFetch, waiting } = await cardsForMessage(
    ctx,
    messageId,
    links,
    now,
    fetchesLinks,
  );
  if (waiting.length > 0) {
    await startFetches(ctx, toFetch);
    await ctx.scheduler.runAfter(GIVE_UP_AFTER_MS, internal.previews.giveUp, {
      messageId,
    });
  }
  return cards;
}

/**
 * `fetchesLinks` false (a visitor's message) gives links missing from the
 * cache a link-only card instead of fetching them.
 */
export async function send(
  ctx: MutationCtx,
  self: string,
  authorName: string,
  args: Args,
  { fetchesLinks = true }: { fetchesLinks?: boolean } = {},
) {
  const access = await requireAccess(ctx, args.conversationId, self);
  const body = args.body.trim();
  validateMessage(body, args.attachments);

  const retried = await alreadySent(ctx, self, args.messageId);
  if (retried !== null) return retried;

  const reply =
    args.threadId === undefined
      ? undefined
      : await replyTo(ctx, args.conversationId, args.threadId, args.threadOnly);
  const message = await storeMessage(
    ctx,
    {
      attachments: args.attachments,
      authorId: self,
      authorName,
      body,
      conversationId: args.conversationId,
      emoji: messageEmojiIn(body, args.emoji),
      mentions: await validMentions(ctx, access, self, body, args.mentions),
      messageId: args.messageId,
      reply,
    },
    { fetchesLinks },
  );
  // Nothing shared is written: the message itself moves the conversation
  // up the inbox and marks it changed (see `toConversation`), so sends to
  // a busy conversation never conflict, and only queries whose results
  // they change run again. A reply kept in its thread isn't what was last
  // read there.
  if (reply?.threadOnly !== true) {
    await markReadUpTo(ctx, access, self, message.sentAt);
  }
  return message;
}

/**
 * Stores a new message, with its link cards, mentions, and place in its
 * thread, and sends its pushes. `send` checks the author may write here;
 * an assistant's reply (assistants.ts) is checked by its host.
 */
export async function storeMessage(
  ctx: MutationCtx,
  {
    reply,
    ...fields
  }: Pick<
    Doc<"messages">,
    | "attachments"
    | "authorId"
    | "authorName"
    | "body"
    | "conversationId"
    | "emoji"
    | "mentions"
    | "messageId"
  > & { readonly reply: Awaited<ReturnType<typeof replyTo>> | undefined },
  options: { fetchesLinks?: boolean; joinsThread?: boolean } = {},
) {
  const sentAt = Date.now();
  const linkPreviews = await startLinkCards(
    ctx,
    fields.messageId,
    fields.body,
    sentAt,
    options,
  );
  const message = {
    ...fields,
    linkPreview: linkPreviews?.[0]?.preview ?? undefined,
    linkPreviews,
    sentAt,
    ...replyFields(reply),
  };
  const id = await ctx.db.insert("messages", message);
  await indexWords(ctx, { ...message, _id: id });
  // A message the conversation shows gets its number once it settles
  // (sequences.ts); a reply kept in its thread doesn't count there.
  if (reply?.threadOnly !== true) {
    await scheduleNumbering(ctx, fields.conversationId);
    // It moves up its members' inboxes a moment later (inboxOrder.ts).
    await scheduleBump(ctx, fields.conversationId);
  }
  // In the same write as the message, so no reader sees both at once.
  await stopTyping(ctx, fields.authorId, fields.conversationId);
  await recordMentions(ctx, message);
  if (reply !== undefined) {
    await addReply(
      ctx,
      { ...reply, authorId: fields.authorId, sentAt },
      { authorJoins: options.joinsThread !== false },
    );
  }
  await ctx.scheduler.runAfter(0, internal.notifications.send, {
    messageId: fields.messageId,
  });
  return { ...message, linkPreview: message.linkPreview ?? null };
}

/**
 * A retried send's message, already stored. Another author's ID is
 * taken.
 */
export async function alreadySent(
  ctx: MutationCtx,
  self: string,
  messageId: string,
) {
  const existing = await ctx.db
    .query("messages")
    .withIndex("by_message", (index) => index.eq("messageId", messageId))
    .unique();
  if (existing === null) return null;
  if (existing.authorId !== self) fail("MESSAGE_ID_TAKEN");
  return toMessage(existing);
}

/** What a reply stores besides a message's fields. */
function replyFields(reply: Awaited<ReturnType<typeof replyTo>> | undefined) {
  if (reply === undefined) return {};
  return {
    quote: reply.quote,
    threadId: reply.threadId,
    threadOnly: reply.threadOnly,
  };
}
