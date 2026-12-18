import type { PdsAnswerSource } from "@decentralized-convex/plugin";

import type {
  Message,
  Reaction,
  ThreadListing,
  ThreadSummary,
  Typist,
} from "./shapes.ts";
import {
  messageEmojiIn,
  validEmoji,
  validReactionEmoji,
} from "./customEmojiNames.ts";

// What each member's PDS is believed about when a conversation's messages,
// reactions, typing, and threads are gathered from all of them (see
// `Operation.trust` in `@decentralized-convex/plugin`). Each PDS stores
// its own accounts' messages and reactions, so it speaks only for those:
// anything it sends about another server's accounts is left out before
// the app sees it. Custom emoji are checked again too, as the PDS that
// stored them checked them: one that isn't well formed shows as its
// `:name:`.

type Source = PdsAnswerSource<{ conversationId: string }>;

// Home checks membership when accepting a write. Its own stored history
// includes people who have since left and assistants summoned into a thread.
// For another server use the complete member addresses that home routed
// this query to. A direct ID also names both participants, even on a
// manually targeted query without routing metadata.
function participant({ args, home, owns, routes }: Source, accountId: string) {
  if (!owns(accountId)) return false;
  if (home === true) return true;
  if (routes !== undefined && !routes.has(accountId)) return false;
  const { conversationId } = args;
  if (!conversationId.startsWith("direct:")) return true;
  const [, left, right] = conversationId.split(":");
  return accountId === left || accountId === right;
}

/**
 * A message from its author's PDS. A reply quoting someone on another
 * server keeps who and which message it quotes, but not the words: those
 * are the replier's PDS's copy, which it could make up. The app shows the
 * quoted message itself when it opens it.
 */
function ownMessage(stored: Message, source: Source): Message | null {
  if (
    stored.conversationId !== source.args.conversationId ||
    !participant(source, stored.authorId)
  )
    return null;
  const message = withWellFormedEmoji(stored);
  const { quote } = message;
  if (quote === undefined || participant(source, quote.authorId))
    return message;
  return {
    ...message,
    quote: {
      authorId: quote.authorId,
      body: "",
      ...(quote.deleted === undefined ? {} : { deleted: quote.deleted }),
      ...(quote.messageId === undefined ? {} : { messageId: quote.messageId }),
    },
  };
}

/** A message with only the custom emoji it may draw (`messageEmojiIn`). */
function withWellFormedEmoji(message: Message): Message {
  if (message.emoji === undefined) return message;
  const emoji = messageEmojiIn(message.body, message.emoji);
  if (emoji?.length === message.emoji.length) return message;
  const { emoji: _dropped, ...rest } = message;
  return emoji === undefined ? rest : { ...rest, emoji };
}

function ownMessages(messages: readonly Message[], source: Source) {
  return messages.flatMap((message) => {
    const own = ownMessage(message, source);
    return own === null ? [] : [own];
  });
}

/** A page of messages: only those its PDS's own accounts sent. */
export function trustMessagePage<
  Page extends { readonly messages: readonly Message[] },
>(page: Page, source: Source): Page {
  return { ...page, messages: ownMessages(page.messages, source) };
}

/** A thread's page: its replies, and its original only from its author's PDS. */
export function trustThreadPage<
  Page extends {
    readonly messages: readonly Message[];
    readonly root: Message | null;
  },
>(page: Page, source: Source): Page {
  return {
    ...page,
    messages: ownMessages(page.messages, source),
    root: page.root === null ? null : ownMessage(page.root, source),
  };
}

/**
 * A PDS's reactions: its own accounts' only. A custom one that isn't well
 * formed shows as its `:name:`, as in apps that don't know custom emoji.
 */
export function trustReactions(reactions: readonly Reaction[], source: Source) {
  return reactions.flatMap((reaction) => {
    if (!participant(source, reaction.accountId)) return [];
    if (validReactionEmoji(reaction.emoji, reaction.custom)) return [reaction];
    const { custom: _dropped, ...plain } = reaction;
    return validEmoji(plain.emoji) ? [plain] : [];
  });
}

export function trustTypists(typists: readonly Typist[], source: Source) {
  return typists.filter((typist) => participant(source, typist.accountId));
}

/**
 * A PDS's count of a thread's replies: the replies it stores, so only its
 * own accounts can have written them. One that names none of its own
 * repliers has no replies to count.
 */
function ownSummary<Summary extends ThreadSummary>(
  summary: Summary,
  source: Source,
): Summary | null {
  const repliers = summary.repliers.filter((id) => participant(source, id));
  return repliers.length === 0 ? null : { ...summary, repliers };
}

export function trustThreadSummaries(
  summaries: readonly ThreadSummary[],
  source: Source,
) {
  return summaries.flatMap((summary) => {
    const own = ownSummary(summary, source);
    return own === null ? [] : [own];
  });
}

/**
 * A PDS's listing of a conversation's threads: its replies (as in
 * `threadSummaries`), and the original only from its author's PDS.
 */
export function trustThreadListings<
  Page extends { readonly threads: readonly ThreadListing[] },
>(page: Page, source: Source): Page {
  return {
    ...page,
    threads: page.threads.flatMap((listing) => {
      if (listing.conversationId !== source.args.conversationId) return [];
      const root =
        listing.root === null ? null : ownMessage(listing.root, source);
      const repliers = listing.repliers.filter((id) => participant(source, id));
      if (repliers.length === 0 && root === null) return [];
      // With none of its own repliers, it stores none of the replies.
      return repliers.length === 0
        ? [{ ...listing, replyCount: 0, repliers, root, unreadCount: 0 }]
        : [{ ...listing, repliers, root }];
    }),
  };
}
