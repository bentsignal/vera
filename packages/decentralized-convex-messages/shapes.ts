import type { Infer } from "convex/values";
import { v } from "convex/values";

import { customEmojiRef, messageEmoji } from "./emojiShapes.ts";
import { spaceMember, spaceRole } from "./spaceShapes.ts";

// The values the messages operations take and return.

export const MESSAGE_PAGE_SIZE = 50;

export const attachment = v.object({
  durationMs: v.optional(v.number()),
  height: v.optional(v.number()),
  kind: v.union(v.literal("image"), v.literal("video"), v.literal("file")),
  mimeType: v.string(),
  name: v.string(),
  size: v.number(),
  thumbnailUrl: v.optional(v.string()),
  url: v.string(),
  width: v.optional(v.number()),
});

export type Attachment = Infer<typeof attachment>;

/** At most this many attachments per message. */
export const MAX_ATTACHMENTS = 10;

export const linkPreview = v.object({
  description: v.optional(v.string()),
  imageUrl: v.optional(v.string()),
  siteName: v.optional(v.string()),
  title: v.optional(v.string()),
  url: v.string(),
  /**
   * A video the link's post holds (a tweet's, say), playable in the app.
   * `imageUrl` is its poster.
   */
  video: v.optional(
    v.object({
      durationMs: v.optional(v.number()),
      height: v.optional(v.number()),
      url: v.string(),
      width: v.optional(v.number()),
    }),
  ),
});

export type LinkPreview = Infer<typeof linkPreview>;

/**
 * A link in a message that gets a preview card. `link` is the URL as
 * written in the message (a preview's `url` is where it led). `preview` is
 * absent while the server fetches it and null when it couldn't, so the app
 * shows a placeholder, then the card, or a card with just the link.
 */
export const linkCard = v.object({
  link: v.string(),
  preview: v.optional(v.union(v.null(), linkPreview)),
});

export type LinkCard = Infer<typeof linkCard>;

/**
 * Someone a message @mentions: their address, and the name written after
 * the `@` in its body (their display name when it was sent). Apps bold
 * `@name` where it appears.
 */
export const mention = v.object({
  accountId: v.string(),
  name: v.string(),
});

export type Mention = Infer<typeof mention>;

/** At most this many mentions per message. */
export const MAX_MENTIONS = 50;

/**
 * Why a message that doesn't @mention someone counts as if it did: it
 * says their display name, or one of their keywords (see
 * `notificationSettings`).
 */
export const said = v.union(
  v.object({ kind: v.literal("name") }),
  v.object({ keyword: v.string(), kind: v.literal("keyword") }),
);

export type Said = Infer<typeof said>;

/**
 * What a group or channel alerts its members about: every message, only
 * ones that @mention them, or nothing (it stays out of activity and sends
 * no pushes). Direct messages are `all` or `none`.
 */
export const alertLevel = v.union(
  v.literal("all"),
  v.literal("mentions"),
  v.literal("none"),
);

export type AlertLevel = Infer<typeof alertLevel>;

/**
 * A kind of row an app's Inbox lists: direct messages and groups
 * (`chats`), channels, and threads you're in.
 */
export const inboxKind = v.union(
  v.literal("chats"),
  v.literal("channels"),
  v.literal("threads"),
);

export type InboxKind = Infer<typeof inboxKind>;

/**
 * What a reply shows of the message it answers: its author, text, and
 * first attachment, as they were when the reply was sent, or since it
 * was edited. Once that message is deleted, the quote is `deleted`, with
 * no text or attachment.
 */
export const quote = v.object({
  attachment: v.optional(attachment),
  authorId: v.string(),
  body: v.string(),
  /** The message it answers was deleted (absent from older PDSs). */
  deleted: v.optional(v.boolean()),
  /** The message it answers (absent from replies older than edits). */
  messageId: v.optional(v.string()),
});

export type Quote = Infer<typeof quote>;

export const message = v.object({
  attachments: v.array(attachment),
  authorId: v.string(),
  authorName: v.string(),
  body: v.string(),
  conversationId: v.string(),
  /**
   * When its author deleted it. Only a thread's original with replies
   * stays, to keep its thread, and then without text, attachments, link
   * previews, or mentions; any other deleted message is gone.
   */
  deletedAt: v.optional(v.number()),
  /**
   * When its author last changed its text (see `editMessage`), leaving out
   * changes within seconds of sending it.
   */
  editedAt: v.optional(v.number()),
  /** The first link's preview, for apps from before `linkPreviews`. */
  linkPreview: v.union(v.null(), linkPreview),
  /**
   * A card for each previewed link, in order, set when the message is
   * sent (absent from PDSs that predate it, which preview only the first
   * link through `linkPreview`).
   */
  linkPreviews: v.optional(v.array(linkCard)),
  /**
   * The custom emoji its body writes as `:name:` (absent when none, and
   * from older PDSs).
   */
  emoji: v.optional(v.array(messageEmoji)),
  /** Who it @mentions (absent when nobody, and from older PDSs). */
  mentions: v.optional(v.array(mention)),
  messageId: v.string(),
  /** A reply's quote of the message it answers, which may be a reply. */
  quote: v.optional(quote),
  sentAt: v.number(),
  /**
   * A reply's thread: the ID of its original. Threads are flat, so this is
   * never another reply's ID.
   */
  threadId: v.optional(v.string()),
  /**
   * A reply that stays in its thread (sent there, or from an older app
   * after the thread's first): `list` leaves these out, so the
   * conversation shows only the replies sent from it.
   */
  threadOnly: v.optional(v.boolean()),
});

export type Message = Infer<typeof message>;

export const conversationKind = v.union(
  v.literal("direct"),
  v.literal("group"),
  v.literal("channel"),
);

export const conversation = v.object({
  /**
   * What it alerts the caller about, after their own choice, their
   * space's, and their defaults (absent from older PDSs: `muted` says).
   */
  alerts: v.optional(alertLevel),
  /**
   * When anything it shows last changed: a message, a reply, an edit, a
   * deletion, or a reaction (absent from older PDSs, and until one has).
   */
  changedAt: v.optional(v.number()),
  conversationId: v.string(),
  kind: conversationKind,
  lastMessage: v.union(v.null(), message),
  /**
   * Who's in a direct message or a group. Empty for a channel, whose
   * members are its space's: `spaceMembers` pages through them.
   */
  members: v.array(v.string()),
  /** Whether it alerts the caller about nothing (`alerts` is `none`). */
  muted: v.boolean(),
  name: v.union(v.null(), v.string()),
  // Optional so results from PDSs that predate them still validate.
  /** When the caller pinned it to the top of their inbox. */
  pinnedAt: v.optional(v.number()),
  /**
   * How far the caller has read it: when the last message they've seen
   * was sent. Their own place, which nobody else is ever shown.
   */
  readAt: v.optional(v.number()),
  /** Channels only: its photo (absent: none, or an older PDS). */
  photoUrl: v.optional(v.string()),
  /** Channels only: whether the caller's inbox lists it. */
  showInInbox: v.optional(v.boolean()),
  spaceId: v.union(v.null(), v.string()),
  /** Channels only: the space's name. */
  spaceName: v.optional(v.string()),
  /**
   * Others' messages since the caller's place that still show: how many
   * in a direct message or a group; in a channel, 1 if any (its row shows
   * a dot, and a badge counts a channel once). At least 1 while the
   * caller has it marked unread (`markUnread`).
   */
  unreadCount: v.number(),
  updatedAt: v.number(),
});

export type Conversation = Infer<typeof conversation>;

export const channel = v.object({
  /**
   * The caller's own choice for the channel; absent when it follows the
   * space's `alerts`.
   */
  alerts: v.optional(alertLevel),
  conversationId: v.string(),
  /** Whether people who join the space start with it muted (absent: no). */
  joinMuted: v.optional(v.boolean()),
  /**
   * Whether people who join the space start with it in their Inbox
   * (absent: yes). At most `MAX_INBOX_CHANNELS` in a space.
   */
  joinShowsInInbox: v.optional(v.boolean()),
  /** Whether the caller hid its alerts (absent from older PDSs: no). */
  muted: v.optional(v.boolean()),
  name: v.string(),
  /** Its photo (absent: none, or an older PDS). */
  photoUrl: v.optional(v.string()),
  /** Whether the caller pinned it for themselves (absent: no). */
  pinned: v.optional(v.boolean()),
  /** Whether the space pins it for everyone (absent: no). */
  pinnedForEveryone: v.optional(v.boolean()),
  position: v.number(),
  /** Whether the caller's inbox lists it (absent from older PDSs: yes). */
  showInInbox: v.optional(v.boolean()),
  unreadCount: v.number(),
});

export type Channel = Infer<typeof channel>;

/**
 * How many of a space's members, channels, or invited people `space`
 * lists (a first page), and `spaceMembers` and `spaceChannels` answer
 * at a time.
 */
export const SPACE_PAGE_SIZE = 50;
/** How many of each `spaces` lists for each space. */
export const SPACE_PREVIEW_SIZE = 20;
/** The most spaces `spaces` lists. */
export const MAX_SPACES_LISTED = 50;
/** The most channels a space pins for everyone. Members pin any number. */
export const MAX_SPACE_PINS = 3;
/** The most channels a space lists in a new member's Inbox. */
export const MAX_INBOX_CHANNELS = 3;

/** A page of a space's channels, by position (see `spaceChannels`). */
export const spaceChannelPage = v.object({
  channels: v.array(channel),
  /** The `after` for the next page, or null at the end. */
  next: v.union(v.null(), v.number()),
});

export const space = v.object({
  /**
   * What its channels alert the caller about, unless a channel has its
   * own choice: theirs for the space, or their channels default (absent
   * from older PDSs: `muted` says).
   */
  alerts: v.optional(alertLevel),
  /** Its banner, 2:1 (absent: none, or an older PDS). */
  bannerUrl: v.optional(v.string()),
  channels: v.array(channel),
  /** People invited who haven't accepted yet (absent from older PDSs). */
  invited: v.optional(v.array(v.string())),
  /** When the caller joined or created it (absent from older PDSs). */
  joinedAt: v.optional(v.number()),
  members: v.array(spaceMember),
  // `channels`, `invited` and `members` are each a first page (see
  // `SPACE_PAGE_SIZE`); these say there are more (absent: none).
  /** More channels than `channels` lists: `spaceChannels` pages them. */
  moreChannels: v.optional(v.boolean()),
  /** More people invited than `invited` lists. */
  moreInvited: v.optional(v.boolean()),
  /** More members than `members` lists: `spaceMembers` pages them. */
  moreMembers: v.optional(v.boolean()),
  /**
   * Whether the caller hid alerts for the whole space, every channel in it
   * (absent from older PDSs: no).
   */
  muted: v.optional(v.boolean()),
  name: v.string(),
  /** Its photo (absent: none, or an older PDS). */
  photoUrl: v.optional(v.string()),
  /**
   * The channels the caller pinned for themselves, in their order (absent
   * from older PDSs). `space` has them all; `spaces` the first few.
   */
  pinnedChannels: v.optional(v.array(channel)),
  /** The channels the space pins for everyone, in its order (likewise). */
  everyonePins: v.optional(v.array(channel)),
  /**
   * What Everyone may (see `SPACE_PERMISSIONS`). Absent from older PDSs,
   * where everyone may `invite` and `addEmoji`.
   */
  everyonePermissions: v.optional(v.array(v.string())),
  /**
   * Whether only the owner may give Administrator roles, or make a role
   * one; otherwise any Administrator may too. Absent from older PDSs,
   * which have no such setting.
   */
  ownerOnlyAdmin: v.optional(v.boolean()),
  /**
   * What the caller may (see `SPACE_PERMISSIONS`). Absent from older PDSs:
   * the owner may do everything, and everyone else what Everyone may.
   */
  permissions: v.optional(v.array(v.string())),
  role: spaceRole,
  /** The caller's roles (absent from older PDSs, and when they have none). */
  roleIds: v.optional(v.array(v.string())),
  spaceId: v.string(),
  unreadCount: v.number(),
});

export type Space = Infer<typeof space>;

/**
 * One account's emoji reaction to a message. A message with several parts
 * (its text, photos, files, link previews) takes reactions on each:
 * `attachment` is the index of the attachment reacted to, `link` the index
 * of the link preview (in `linkPreviews`), and with neither, the reaction
 * is to the message itself: its text, or its first attachment when it has
 * no text, or its first link preview when its text is only links.
 */
export const reaction = v.object({
  accountId: v.string(),
  attachment: v.optional(v.number()),
  custom: v.optional(customEmojiRef),
  emoji: v.string(),
  link: v.optional(v.number()),
  messageId: v.string(),
  reactedAt: v.number(),
});

export type Reaction = Infer<typeof reaction>;

/**
 * Someone joining or leaving a group, which apps show between its
 * messages. `by` is who added someone who joined.
 */
export const memberEvent = v.object({
  accountId: v.string(),
  at: v.number(),
  by: v.optional(v.string()),
  eventId: v.string(),
  kind: v.union(v.literal("joined"), v.literal("left")),
});

export type MemberEvent = Infer<typeof memberEvent>;

/** `memberEvents` lists at most this many, the newest. */
export const MAX_MEMBER_EVENTS = 200;

/**
 * A message's thread as one PDS knows it: how many replies it stores and
 * who wrote the newest. Apps add up every member's PDS's summaries.
 */
export const threadSummary = v.object({
  /** When the newest reply here was sent. */
  lastReplyAt: v.number(),
  replyCount: v.number(),
  /** Who wrote the replies here, newest first, at most `MAX_REPLIERS`. */
  repliers: v.array(v.string()),
  threadId: v.string(),
});

export type ThreadSummary = Infer<typeof threadSummary>;

/** At most this many repliers per summary. */
export const MAX_REPLIERS = 5;

/** A thread's original message and one page of its replies, oldest first. */
export const threadPage = v.object({
  hasNewer: v.boolean(),
  hasOlder: v.boolean(),
  messages: v.array(message),
  /** Null from a PDS that doesn't store the original. */
  root: v.union(v.null(), message),
});

/**
 * A thread in a list of them, as one PDS knows it: its replies stored
 * there, the message it answers, and the caller's place in it. Apps add
 * up every member's PDS's listings, as with `threadSummary`.
 */
const threadListingFields = {
  conversationId: v.string(),
  /**
   * Whether the caller is in the thread with its bell on (see
   * `setThreadFollowed`). A thread whose bell they turned off isn't theirs.
   */
  following: v.boolean(),
  /** When the newest reply here was sent. */
  lastReplyAt: v.number(),
  /** How far the caller has read it; null when they aren't in it here. */
  lastReadAt: v.union(v.null(), v.number()),
  replyCount: v.number(),
  /** Who wrote the replies here, newest first, at most `MAX_REPLIERS`. */
  repliers: v.array(v.string()),
  /** The message it answers; null from a PDS that doesn't store it. */
  root: v.union(v.null(), message),
  threadId: v.string(),
  /**
   * 1 if others replied here after `lastReadAt` (leaving out the first,
   * which shows, and is read, in the conversation), else 0: rows show a
   * dot. Also 1 while they have it marked unread (`markThreadUnread`).
   * Zero when the caller isn't following it. (PDSs before this
   * counted them, at most `MAX_THREAD_UNREAD`.)
   */
  unreadCount: v.number(),
};

export const threadListing = v.object(threadListingFields);

export type ThreadListing = Infer<typeof threadListing>;

/** A page of a conversation's threads, newest reply first. */
export const threadListingPage = v.object({
  /** Whether older threads exist beyond this page (see `threads`). */
  hasMore: v.boolean(),
  threads: v.array(threadListing),
});

/** At most this many threads per page of `threads`. */
export const THREAD_PAGE_SIZE = 30;

/** Unread replies counted per thread. */
export const MAX_THREAD_UNREAD = 99;

/** The caller's place in a thread. */
export const threadState = v.object({
  /** Whether the caller hears about new replies (the thread's bell). */
  following: v.boolean(),
  /** How far the caller has read; null before they've opened it. */
  lastReadAt: v.union(v.null(), v.number()),
});

export type ThreadState = Infer<typeof threadState>;

/**
 * How long someone shows as typing after their app last said so. Apps say
 * so again every `TYPING_REFRESH` while the text keeps changing.
 */
export const TYPING_TIMEOUT = 6_000;
/** How often an app repeats `setTyping` while its text keeps changing. */
export const TYPING_REFRESH = 3_000;

/**
 * How long a conversation or thread counts as on screen after the app
 * last said so with `setReading`. Apps say so again every
 * `READING_REFRESH` while it stays open with the app in front.
 */
export const READING_TIMEOUT = 90_000;
/** How often an app repeats `setReading` while it shows a conversation. */
export const READING_REFRESH = 60_000;

/**
 * Someone typing in a conversation (or a thread of it). `expiresIn` is
 * how long they still show as typing, from when the PDS answered: apps
 * count it down from when the answer arrived, so their clock never has to
 * agree with the PDS's. `typedAt` is the PDS's time, to compare with the
 * `sentAt` of messages stored on the same PDS.
 */
export const typist = v.object({
  accountId: v.string(),
  expiresIn: v.number(),
  /** When this bout of typing began, so apps keep typists in order. */
  startedAt: v.number(),
  typedAt: v.number(),
});

export type Typist = Infer<typeof typist>;

/** At most this many messages per `reactions` query. */
export const MAX_REACTION_MESSAGES = 100;

/** At most this many results from a `since` query (`reactions`, `threadSummaries`). */
export const MAX_SINCE_RESULTS = 1000;

/** Oldest first. `hasOlder`/`hasNewer` say whether more exist beyond it. */
export const messagePage = v.object({
  hasNewer: v.boolean(),
  hasOlder: v.boolean(),
  messages: v.array(message),
});

/** What an activity item needs to name its conversation. */
export const activityConversation = v.object({
  conversationId: v.string(),
  kind: conversationKind,
  members: v.array(v.string()),
  name: v.union(v.null(), v.string()),
  spaceId: v.union(v.null(), v.string()),
  /** Channels only: the space's name. */
  spaceName: v.optional(v.string()),
});

export type ActivityConversation = Infer<typeof activityConversation>;

/** A thread the caller is in, for their inbox, with its conversation. */
export const inboxThread = v.object({
  ...threadListingFields,
  conversation: activityConversation,
  /** Its newest reply stored here. */
  latest: v.union(v.null(), message),
});

export type InboxThread = Infer<typeof inboxThread>;

/** At most this many threads in `inboxThreads`. */
export const MAX_INBOX_THREADS = 100;

/**
 * Which pushes an account gets. `enabled` off silences all of them; the
 * rest turn off one kind each. Muted conversations and spaces stay silent
 * either way.
 *
 * `groupAlerts` and `channelAlerts` are what groups and channels alert
 * about (activity and pushes) unless the conversation or space has its
 * own choice. `groups` and `channels` are whether those aren't `none`,
 * for apps from before them (absent from older PDSs).
 */
export const notificationSettings = v.object({
  channelAlerts: v.optional(alertLevel),
  channels: v.boolean(),
  directMessages: v.boolean(),
  enabled: v.boolean(),
  groupAlerts: v.optional(alertLevel),
  groups: v.boolean(),
  invites: v.boolean(),
  /**
   * Words that make a message alert the caller as an @mention would, when
   * it says one (absent from older PDSs).
   */
  keywords: v.optional(v.array(v.string())),
  reactions: v.boolean(),
  // Optional so results from PDSs that predate threads still validate.
  /** Replies to the caller's own messages. */
  replies: v.optional(v.boolean()),
  /** New replies in threads the caller is in. */
  threadReplies: v.optional(v.boolean()),
  /**
   * Messages that say the caller's display name, heard as @mentions are
   * (absent from older PDSs).
   */
  yourName: v.optional(v.boolean()),
});

export type NotificationSettings = Infer<typeof notificationSettings>;

/** What `setNotificationSettings` changes: any of the settings. */
export const notificationSettingsChange = v.object({
  channelAlerts: v.optional(alertLevel),
  channels: v.optional(v.boolean()),
  directMessages: v.optional(v.boolean()),
  enabled: v.optional(v.boolean()),
  groupAlerts: v.optional(alertLevel),
  groups: v.optional(v.boolean()),
  invites: v.optional(v.boolean()),
  /** The whole list, replacing the one before. */
  keywords: v.optional(v.array(v.string())),
  reactions: v.optional(v.boolean()),
  replies: v.optional(v.boolean()),
  threadReplies: v.optional(v.boolean()),
  yourName: v.optional(v.boolean()),
});

/** At most this many keywords, each at most `MAX_KEYWORD_LENGTH` long. */
export const MAX_KEYWORDS = 50;
export const MAX_KEYWORD_LENGTH = 50;
