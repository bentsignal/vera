import { defineOperation } from "@decentralized-convex/plugin";
import { v } from "convex/values";

import { activityItem, compactActivity } from "./activityShapes.ts";
import { customEmoji, quickReaction } from "./emojiShapes.ts";
import { inboxPage } from "./inboxShapes.ts";
import { searchResults } from "./searchShapes.ts";
import {
  conversation,
  linkCard,
  memberEvent,
  messagePage,
  notificationSettings,
  reaction,
  space,
  spaceChannelPage,
  threadPage,
  threadState,
  threadSummary,
  typist,
} from "./shapes.ts";
import {
  spaceInvite,
  spaceInviteLink,
  spaceInviteLinkPreview,
  spaceMemberPage,
  spaceRoleInfo,
} from "./spaceShapes.ts";
import { threadListQueries } from "./threadOperations.ts";
import {
  trustMessagePage,
  trustReactions,
  trustThreadPage,
  trustThreadSummaries,
  trustTypists,
} from "./trust.ts";

/** What the Messages protocol reads (see `messagesProtocol`). */
export const queries = {
  /**
   * Your conversations: your pinned ones and the newest
   * `LEGACY_INBOX_ROWS` others (apps from before `inboxPage`). With
   * `channels`, it also lists the channels of your spaces that you haven't
   * left out of it; without, it lists only direct messages and groups (as
   * apps before the unified inbox expect).
   */
  inbox: defineOperation({
    args: v.object({ channels: v.optional(v.boolean()) }),
    returns: v.array(conversation),
  }),
  /**
   * One page of your inbox, newest first (see `inboxPage`): the newest
   * `limit` (at most and by default `INBOX_PAGE_SIZE`) conversations with
   * activity before `before`, and on the first page (no `before`), your
   * pinned ones. Pass the page's `next` as `before` for the one after.
   * `channels` as in `inbox`. Its first answer includes each row (its
   * `conversation` query) and the people they show, so a page arrives in
   * one round trip.
   */
  inboxPage: defineOperation({
    args: v.object({
      before: v.optional(v.number()),
      channels: v.optional(v.boolean()),
      limit: v.optional(v.number()),
    }),
    returns: inboxPage,
  }),
  /**
   * The conversations in your inbox (as `inbox` lists them), by ID, in no
   * particular order. It changes only when the list does (joining,
   * leaving, a rename, a pin); each row is its `conversation` query,
   * which changes with its messages. Its first answer includes every row,
   * already worked out, and the people they show, so an inbox opens in
   * one round trip.
   */
  inboxConversations: defineOperation({
    args: v.object({ channels: v.optional(v.boolean()) }),
    returns: v.array(v.string()),
  }),
  /**
   * What happened while you were away, newest first: messages from others
   * (one item per conversation) and others' reactions to your messages
   * (one per message). With `threads`, also new replies in threads
   * you're in (one per thread); with `mentions`, each message that
   * @mentions you is its own `mention` item. With `aboutYou`, only what's
   * about you: no `messages` items (the Inbox has those), and each reply
   * to your message sent in a group or channel is its own `reply` item.
   * Each conversation shows what it alerts you about, and channels left
   * out of the inbox show only mentions and replies. An item lasts until a
   * day after you saw it (see `markActivitySeen`), and nothing older than
   * `ACTIVITY_HORIZON` shows. With `compact`, each conversation is listed
   * once (`compactActivity`) and its items point at it, rather than each
   * repeating it.
   */
  activity: defineOperation({
    args: v.object({
      aboutYou: v.optional(v.boolean()),
      compact: v.optional(v.boolean()),
      mentions: v.optional(v.boolean()),
      threads: v.optional(v.boolean()),
    }),
    returns: v.union(v.array(activityItem), compactActivity),
  }),
  /** Which pushes you get (see `setNotificationSettings`). */
  notificationSettings: defineOperation({
    args: v.object({}),
    returns: notificationSettings,
  }),
  conversation: defineOperation({
    args: v.object({ conversationId: v.string() }),
    returns: v.union(v.null(), conversation),
  }),
  list: defineOperation({
    // At most one cursor: older than `before`, newer than `after`, centered
    // on the `around` message ID, or the latest page when none is given.
    // `limit` makes a page newer than `after` smaller than
    // `MESSAGE_PAGE_SIZE`: an app following the newest messages keeps its
    // newest page small, since every message sent resends all of it.
    args: v.object({
      after: v.optional(v.number()),
      around: v.optional(v.string()),
      before: v.optional(v.number()),
      conversationId: v.string(),
      limit: v.optional(v.number()),
    }),
    returns: messagePage,
    trust: trustMessagePage,
  }),
  /**
   * Messages that say every word of `text` (each word starting one of the
   * message's, ignoring case), newest first, a page at a time (about
   * `SEARCH_PAGE_SIZE`), with their conversations. Pass a page's `next`
   * as `cursor` for the next one. Start another group of conversations
   * with `afterConversation` from `moreScopes`. With `related`, resolve
   * only the specified semantic candidates, omitting keyword hits. Without
   * `conversationId`, it searches every conversation you can read,
   * channels left out of your inbox included; with it, that conversation
   * only. Replies kept in their thread count too (`threadOnly`). Only
   * this PDS answers, and it stores only its own accounts' messages, so
   * messages written on other servers aren't found yet. Its first answer
   * includes the profiles its results show.
   */
  searchMessages: defineOperation({
    args: v.object({
      afterConversation: v.optional(v.string()),
      related: v.optional(v.array(v.string())),
      conversationId: v.optional(v.string()),
      cursor: v.optional(v.string()),
      text: v.string(),
    }),
    returns: searchResults,
  }),
  /** A group's newest `MAX_MEMBER_EVENTS` joins and leaves, oldest first. */
  memberEvents: defineOperation({
    args: v.object({ conversationId: v.string() }),
    returns: v.array(memberEvent),
  }),
  /**
   * Reactions to the given messages, or with `since` instead, every
   * reaction made after then (at most `MAX_SINCE_RESULTS`, the newest),
   * gathered from every member's PDS (each stores its own accounts'
   * reactions). `since` covers messages still arriving with one query
   * that doesn't change as they do.
   */
  reactions: defineOperation({
    args: v.object({
      conversationId: v.string(),
      messageIds: v.optional(v.array(v.string())),
      since: v.optional(v.number()),
    }),
    returns: v.array(reaction),
    trust: trustReactions,
  }),
  /**
   * Your quick reactions, the emoji offered first when reacting, in order,
   * kept on your home PDS so every device shows the same ones. Null until
   * you change them: apps then offer their own defaults.
   */
  quickReactions: defineOperation({
    args: v.object({}),
    // An object, not the list itself: a query's lists merge across PDSs.
    returns: v.union(v.null(), v.object({ reactions: v.array(quickReaction) })),
  }),
  /**
   * Your custom emoji, or with `spaceId`, that space's (members only), by
   * name. Like other space queries, the home PDS answers.
   */
  customEmoji: defineOperation({
    args: v.object({ spaceId: v.optional(v.string()) }),
    // An object, not the list itself: a query's lists merge across PDSs.
    returns: v.object({ emoji: v.array(customEmoji) }),
  }),
  /**
   * Who else is typing in a conversation, or with `threadId`, in that
   * thread, gathered from every member's PDS (each stores its own
   * accounts' typing).
   */
  typing: defineOperation({
    args: v.object({
      conversationId: v.string(),
      threadId: v.optional(v.string()),
    }),
    returns: v.array(typist),
    trust: trustTypists,
  }),
  /**
   * A thread: its original message and one page of replies, oldest
   * first, gathered from every member's PDS. At most one cursor: older
   * than `before`, newer than `after`, or the latest page. `limit` as in
   * `list`.
   */
  thread: defineOperation({
    args: v.object({
      after: v.optional(v.number()),
      before: v.optional(v.number()),
      conversationId: v.string(),
      limit: v.optional(v.number()),
      threadId: v.string(),
    }),
    returns: threadPage,
    trust: trustThreadPage,
  }),
  /**
   * The threads of the given messages that have replies, or with `since`
   * instead, every thread replied to after then (at most
   * `MAX_SINCE_RESULTS`, the newest), from every member's PDS (each counts
   * the replies it stores).
   */
  threadSummaries: defineOperation({
    args: v.object({
      conversationId: v.string(),
      messageIds: v.optional(v.array(v.string())),
      since: v.optional(v.number()),
    }),
    returns: v.array(threadSummary),
    trust: trustThreadSummaries,
  }),
  ...threadListQueries,
  /** Your place in a thread: its bell, and how far you've read. */
  threadState: defineOperation({
    args: v.object({ conversationId: v.string(), threadId: v.string() }),
    returns: threadState,
  }),
  /**
   * What this PDS has fetched of each link's preview so far (see
   * `prefetchLinkPreviews`), at most `MAX_LINK_PREVIEWS` links.
   */
  linkPreviews: defineOperation({
    args: v.object({ urls: v.array(v.string()) }),
    returns: v.array(linkCard),
  }),
  spaces: defineOperation({
    args: v.object({}),
    returns: v.array(space),
  }),
  space: defineOperation({
    args: v.object({ spaceId: v.string() }),
    returns: v.union(v.null(), space),
  }),
  /** Spaces you've been invited to and haven't answered, newest first. */
  /**
   * A page of a space's members, by address: those after `after` (the
   * last page's `next`), `SPACE_PAGE_SIZE` at a time. With `search`, the
   * first `SPACE_PAGE_SIZE` whose address matches it, best first, in one
   * page.
   */
  spaceMembers: defineOperation({
    args: v.object({
      after: v.optional(v.string()),
      search: v.optional(v.string()),
      spaceId: v.string(),
    }),
    returns: v.union(v.null(), spaceMemberPage),
  }),
  /**
   * A page of a space's channels, by position: those after `after` (the
   * last page's `next`), `SPACE_PAGE_SIZE` at a time. With `search`, the
   * first `SPACE_PAGE_SIZE` whose name matches it, best first, in one
   * page.
   */
  spaceChannels: defineOperation({
    args: v.object({
      after: v.optional(v.number()),
      search: v.optional(v.string()),
      spaceId: v.string(),
    }),
    returns: v.union(v.null(), spaceChannelPage),
  }),
  /**
   * A space's roles in rank order (see `spaceRoleInfo`), for its members;
   * null for anyone else.
   */
  spaceRoles: defineOperation({
    args: v.object({ spaceId: v.string() }),
    // An object, not the list itself: a query's lists merge across PDSs.
    returns: v.union(v.null(), v.object({ roles: v.array(spaceRoleInfo) })),
  }),
  spaceInvites: defineOperation({
    args: v.object({}),
    returns: v.array(spaceInvite),
  }),
  /**
   * A space's unexpired invite links: all of them with `manageInvites`,
   * otherwise your own.
   */
  spaceInviteLinks: defineOperation({
    args: v.object({ spaceId: v.string() }),
    returns: v.array(spaceInviteLink),
  }),
  /** Where an invite link leads; null when it's unknown or expired. */
  spaceInviteLinkPreview: defineOperation({
    args: v.object({ code: v.string() }),
    returns: v.union(v.null(), spaceInviteLinkPreview),
  }),
};
