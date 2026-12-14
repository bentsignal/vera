import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

import { messageEmoji } from "./emojiShapes.ts";
import { emojiTables } from "./emojiTables.ts";
import {
  alertLevel,
  attachment,
  conversationKind,
  customEmojiRef,
  inboxKind,
  linkCard,
  linkPreview,
  mention,
  quote,
  said,
  spaceRole,
} from "./protocol.ts";

export default defineSchema({
  // Accounts the host answers people with, which anyone can @mention into
  // a conversation they're in without it being a member (assistants.ts).
  assistants: defineTable({ accountId: v.string() }).index("by_account", [
    "accountId",
  ]),
  conversations: defineTable({
    conversationId: v.string(),
    createdBy: v.string(),
    // When anything a conversation shows last changed, before
    // `conversationChanges`; no longer written.
    changedAt: v.optional(v.number()),
    kind: conversationKind,
    name: v.optional(v.string()),
    position: v.optional(v.number()),
    spaceId: v.optional(v.string()),
    // When it was created, renamed, or last messaged before messages
    // stopped writing here; its newest message counts too (see
    // `toConversation`).
    updatedAt: v.number(),
  })
    .index("by_conversation", ["conversationId"])
    .index("by_space", ["spaceId"])
    .index("by_space_position", ["spaceId", "position"]),
  // When a conversation's reactions, edits, or deletions last changed it
  // (see `markChanged`), apart from the conversation itself, which every
  // query reads to check access and which a busy conversation would
  // otherwise rewrite many times a second. New messages aren't recorded
  // here: they're the newest message, which is read instead.
  conversationChanges: defineTable({
    changedAt: v.number(),
    conversationId: v.string(),
  }).index("by_conversation", ["conversationId"]),
  // How far each account has read each conversation, apart from its member
  // row: every message moves the sender's, and the member rows are read by
  // every query in the conversation (for its routes). Absent until first
  // read since this table was added; `members.lastReadAt` (or, in a
  // channel, joining its space) stands in until then.
  readStates: defineTable({
    accountId: v.string(),
    conversationId: v.string(),
    lastReadAt: v.number(),
  }).index("by_conversation_account", ["conversationId", "accountId"]),
  // Direct and group members, plus per-account read state and settings for
  // channels.
  members: defineTable({
    accountId: v.string(),
    // The account's own choice of alerts; absent follows its space's (for
    // a channel) or its defaults. `muted` is whether it's `none`, and rows
    // from before this have only that.
    alerts: v.optional(alertLevel),
    // When alerts were last turned back on: activity from before, while
    // muted, never shows.
    alertsSince: v.optional(v.number()),
    conversationId: v.string(),
    // A channel left out of the inbox; it still appears in its space.
    hiddenFromInbox: v.optional(v.boolean()),
    // How far it had read before `readStates`; no longer written.
    lastReadAt: v.number(),
    muted: v.boolean(),
    // When the account pinned the conversation to the top of its inbox.
    pinnedAt: v.optional(v.number()),
    role: spaceRole,
  })
    .index("by_account", ["accountId"])
    .index("by_conversation_account", ["conversationId", "accountId"]),
  // Each account's inbox, ordered by latest activity, so it's read a page
  // at a time (see .plans/inbox-paging.md). One row per account and
  // conversation it lists; only an ordering, as every read checks access.
  // A message moves its conversation's rows up a moment later
  // (inboxOrder.ts), never in the send itself.
  inboxEntries: defineTable({
    accountId: v.string(),
    // Its conversation's latest activity, as `updatedAt` has it.
    activityAt: v.number(),
    conversationId: v.string(),
    pinnedAt: v.optional(v.number()),
    // `chats` (direct and group), `channels`, or `hidden` (a channel
    // left out of the inbox).
    section: v.union(
      v.literal("chats"),
      v.literal("channels"),
      v.literal("hidden"),
    ),
    // A channel's space, so leaving the space removes its rows.
    spaceId: v.optional(v.string()),
  })
    .index("by_account_section_activity", [
      "accountId",
      "section",
      "activityAt",
    ])
    .index("by_account_pinned", ["accountId", "pinnedAt"])
    .index("by_account_conversation", ["accountId", "conversationId"])
    .index("by_account_space", ["accountId", "spaceId"])
    .index("by_conversation", ["conversationId"]),
  // How far each conversation has been moved up its members' inboxes
  // (`inboxEntries`), and the pass under way, if one is.
  inboxBumps: defineTable({
    conversationId: v.string(),
    // The pass under way: where it's got to, and what it's moving them to.
    cursor: v.optional(v.number()),
    target: v.optional(v.number()),
    // Every entry has at least this activity.
    through: v.number(),
  }).index("by_conversation", ["conversationId"]),
  // People joining (added by `by`) and leaving groups, shown between
  // their messages.
  memberEvents: defineTable({
    accountId: v.string(),
    at: v.number(),
    by: v.optional(v.string()),
    conversationId: v.string(),
    kind: v.union(v.literal("joined"), v.literal("left")),
  }).index("by_conversation_at", ["conversationId", "at"]),
  messages: defineTable({
    attachments: v.array(attachment),
    authorId: v.string(),
    authorName: v.string(),
    body: v.string(),
    conversationId: v.string(),
    // A deleted thread original kept for its replies (see `message`).
    deletedAt: v.optional(v.number()),
    editedAt: v.optional(v.number()),
    linkPreview: v.optional(linkPreview),
    linkPreviews: v.optional(v.array(linkCard)),
    mentions: v.optional(v.array(mention)),
    // The custom emoji its body writes as `:name:` (see `message`).
    emoji: v.optional(v.array(messageEmoji)),
    messageId: v.string(),
    // Who it counts as @mentioning because it says their name or a keyword
    // (see `noteWords`), set once its push works that out. Only for this
    // PDS's activity and pushes, never in what's sent.
    saidTo: v.optional(v.array(v.string())),
    // A reply's quote of the message it answers, its thread (the original's
    // ID), and whether it stays out of the conversation (one sent in the
    // thread). See `message` in the protocol.
    quote: v.optional(quote),
    sentAt: v.number(),
    threadId: v.optional(v.string()),
    threadOnly: v.optional(v.boolean()),
  })
    .index("by_message", ["messageId"])
    .index("by_conversation_sent", ["conversationId", "sentAt"])
    // What the conversation shows: `threadOnly` undefined.
    .index("by_chat_sent", ["conversationId", "threadOnly", "sentAt"])
    .index("by_thread_sent", ["threadId", "sentAt"])
    // Replies to an account's messages, so their activity finds them,
    // and reading a conversation sees those in it.
    .index("by_quote_author_sent", ["quote.authorId", "sentAt"])
    .index("by_quote_author_conversation_sent", [
      "quote.authorId",
      "conversationId",
      "sentAt",
    ]),
  // Each message a conversation shows (not one kept in its thread), with
  // its number in sent order, so unread messages are counted without
  // reading them (see sequences.ts).
  chatSequence: defineTable({
    conversationId: v.string(),
    // Deleted since it was numbered: no longer counted.
    deleted: v.optional(v.boolean()),
    messageId: v.string(),
    sentAt: v.number(),
    seq: v.number(),
  })
    .index("by_conversation_seq", ["conversationId", "seq"])
    .index("by_conversation_sent", ["conversationId", "sentAt"])
    .index("by_conversation_deleted_seq", ["conversationId", "deleted", "seq"])
    .index("by_message", ["messageId"]),
  // One-time work's progress, by key (see sequences.ts).
  sequencing: defineTable({ done: v.boolean(), key: v.string() }).index(
    "by_key",
    ["key"],
  ),
  // One per account a message @mentions, or says the name or a keyword
  // of (`said`), so their activity finds it.
  mentions: defineTable({
    accountId: v.string(),
    conversationId: v.string(),
    messageId: v.string(),
    said: v.optional(said),
    sentAt: v.number(),
    // The thread of a reply kept there, which shows it instead of the
    // conversation.
    threadId: v.optional(v.string()),
  })
    .index("by_account_sent", ["accountId", "sentAt"])
    .index("by_account_conversation_sent", [
      "accountId",
      "conversationId",
      "sentAt",
    ]),
  // Each thread with replies stored here: how many, and its newest.
  threads: defineTable({
    conversationId: v.string(),
    lastReplyAt: v.number(),
    replyCount: v.number(),
    // Who wrote its replies, newest first, at most `MAX_REPLIERS`.
    repliers: v.array(v.string()),
    // The author of the message it answers, when that's stored here.
    rootAuthorId: v.optional(v.string()),
    threadId: v.string(),
  })
    .index("by_thread", ["threadId"])
    .index("by_conversation_reply", ["conversationId", "lastReplyAt"]),
  // Accounts in a thread: the original's author, everyone who replied, and
  // anyone who turned its bell on.
  threadMembers: defineTable({
    accountId: v.string(),
    conversationId: v.string(),
    // The thread's newest reply, so an account's threads list by activity.
    lastReplyAt: v.number(),
    lastReadAt: v.number(),
    // The account turned the thread's bell off.
    unfollowed: v.optional(v.boolean()),
    threadId: v.string(),
  })
    .index("by_thread_account", ["threadId", "accountId"])
    .index("by_account_reply", ["accountId", "lastReplyAt"]),
  // Link previews fetched recently, shared by everyone on this PDS, so a
  // link prefetched while typing is ready when the message is sent.
  linkPreviewCache: defineTable({
    // Deleted once this passes; a fetch that never finished is retried.
    expiresAt: v.number(),
    // Set once fetched; null when the link had no preview.
    preview: v.optional(v.union(v.null(), linkPreview)),
    url: v.string(),
  }).index("by_url", ["url"]),
  // Messages whose card for `url` waits on a fetch in flight.
  linkPreviewWaits: defineTable({
    messageId: v.string(),
    url: v.string(),
  })
    .index("by_url", ["url"])
    .index("by_message", ["messageId"]),
  // Each account's allowance of link previews fetched ahead of a send
  // (prefetchLimits.ts).
  prefetchLimits: defineTable({
    accountId: v.string(),
    tokens: v.number(),
    updatedAt: v.number(),
  }).index("by_account", ["accountId"]),
  // Reactions by this PDS's accounts, to messages stored on any PDS.
  reactions: defineTable({
    accountId: v.string(),
    // The attachment or link preview reacted to, by index; neither for the
    // message itself (see `reaction` in the protocol).
    attachment: v.optional(v.number()),
    conversationId: v.string(),
    // A custom emoji's ID and image; `emoji` is then its `:name:`.
    custom: v.optional(customEmojiRef),
    emoji: v.string(),
    link: v.optional(v.number()),
    messageId: v.string(),
    // Who wrote the message, when it's stored here too, so its author's
    // activity can list reactions to it.
    messageAuthorId: v.optional(v.string()),
    reactedAt: v.number(),
  })
    .index("by_message", ["messageId"])
    .index("by_message_account", ["messageId", "accountId"])
    .index("by_author_reacted", ["messageAuthorId", "reactedAt"])
    // Reactions to an account's messages in one conversation, which
    // reading it sees (see `seeConversationActivity`).
    .index("by_author_conversation_reacted", [
      "messageAuthorId",
      "conversationId",
      "reactedAt",
    ])
    // Reactions since a time, for the newest messages (see `reactions`).
    .index("by_conversation_reacted", ["conversationId", "reactedAt"]),
  // Who among this PDS's accounts is typing, one row per account and
  // conversation, left behind once it times out (see `TYPING_TIMEOUT`).
  typing: defineTable({
    accountId: v.string(),
    conversationId: v.string(),
    startedAt: v.number(),
    // Typing a reply in this thread rather than in the conversation.
    threadId: v.optional(v.string()),
    typedAt: v.number(),
  })
    .index("by_conversation", ["conversationId", "typedAt"])
    // Who's typing in the conversation itself (no thread) or one thread.
    .index("by_conversation_thread_typed", [
      "conversationId",
      "threadId",
      "typedAt",
    ])
    .index("by_account_conversation", ["accountId", "conversationId"]),
  // The conversation (or thread in it) each of this PDS's accounts has on
  // screen, one row per account and conversation, as its app last said
  // (see `READING_TIMEOUT`). A push for a message there waits a moment
  // for them to read it (notifications.ts).
  readers: defineTable({
    accountId: v.string(),
    conversationId: v.string(),
    // Reading this thread rather than the conversation.
    threadId: v.optional(v.string()),
    at: v.number(),
  }).index("by_account_conversation", ["accountId", "conversationId"]),
  // Each time an account saw an activity item (`key`) on screen, through
  // the newest activity in it then. Only the newest sighting older than a
  // day matters, so older ones are deleted.
  activitySightings: defineTable({
    accountId: v.string(),
    key: v.string(),
    seenAt: v.number(),
    through: v.number(),
  })
    .index("by_account_key", ["accountId", "key", "seenAt"])
    .index("by_account_seen", ["accountId", "seenAt"]),
  spaces: defineTable({
    createdBy: v.string(),
    name: v.string(),
    spaceId: v.string(),
  }).index("by_space", ["spaceId"]),
  spaceMembers: defineTable({
    accountId: v.string(),
    // The account's choice of alerts for the space's channels (see
    // members); absent follows its channels default.
    alerts: v.optional(alertLevel),
    // When the space's alerts were last turned back on (see members).
    alertsSince: v.optional(v.number()),
    // Alerts hidden for every channel in the space.
    muted: v.optional(v.boolean()),
    role: spaceRole,
    spaceId: v.string(),
  })
    .index("by_account", ["accountId"])
    .index("by_space_account", ["spaceId", "accountId"]),
  // People invited to a space who haven't accepted or declined yet.
  spaceInvites: defineTable({
    accountId: v.string(),
    invitedBy: v.string(),
    spaceId: v.string(),
  })
    .index("by_account", ["accountId"])
    .index("by_space_account", ["spaceId", "accountId"]),
  // Links into a space; `expiresAt` is absent on ones that never expire.
  spaceInviteLinks: defineTable({
    code: v.string(),
    createdBy: v.string(),
    expiresAt: v.optional(v.number()),
    spaceId: v.string(),
  })
    .index("by_code", ["code"])
    .index("by_space", ["spaceId"]),
  // People an owner removed from a space: invite links made before the
  // row was created don't let them back in (spaceRemovals.ts).
  spaceRemovals: defineTable({
    accountId: v.string(),
    spaceId: v.string(),
  }).index("by_space_account", ["spaceId", "accountId"]),
  // Kinds of pushes an account turned off; absent fields are on. Default
  // alerts for groups and channels are `groupAlerts`
  // and `channelAlerts`, or else `none` where `groups` or `channels` is
  // false, else `all`.
  notificationSettings: defineTable({
    accountId: v.string(),
    channelAlerts: v.optional(alertLevel),
    channels: v.optional(v.boolean()),
    directMessages: v.optional(v.boolean()),
    enabled: v.optional(v.boolean()),
    groupAlerts: v.optional(alertLevel),
    groups: v.optional(v.boolean()),
    invites: v.optional(v.boolean()),
    // Words that alert the account when a message says one.
    keywords: v.optional(v.array(v.string())),
    reactions: v.optional(v.boolean()),
    replies: v.optional(v.boolean()),
    threadReplies: v.optional(v.boolean()),
    // Pushes for messages that say the account's name: off until turned on.
    yourName: v.optional(v.boolean()),
  }).index("by_account", ["accountId"]),
  ...emojiTables,
  pushTokens: defineTable({
    accountId: v.string(),
    // The kinds of rows the device's Inbox lists, from apps whose Activity
    // is about you (see `registerPushToken`).
    inbox: v.optional(v.array(inboxKind)),
    // The app on this device shows threads (see `registerPushToken`).
    threads: v.optional(v.boolean()),
    token: v.string(),
  })
    .index("by_account", ["accountId"])
    .index("by_token", ["token"]),
  // Each account's app icon badge as its pushes last counted it, for the
  // pushes right after to build on rather than count again (see
  // badgeCache.ts). One row an account, written by its pushes, and by its
  // own changes for a few seconds after one.
  pushBadges: defineTable({
    accountId: v.string(),
    // Each kind of app's count (see `badgeKey`), when it was counted, and
    // what each row Home counts added to it.
    counts: v.array(
      v.object({
        count: v.number(),
        countedAt: v.number(),
        key: v.string(),
        rows: v.array(
          v.object({ conversationId: v.string(), count: v.number() }),
        ),
      }),
    ),
    // Until when the account's changes to what the badge counts move
    // `version` (a while after each push), so a count read before one
    // isn't saved.
    liveUntil: v.number(),
    // Moved by every write, so a count read before one isn't saved.
    version: v.number(),
  }).index("by_account", ["accountId"]),
});
