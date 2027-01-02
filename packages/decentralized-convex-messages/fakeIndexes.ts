// Tests only: each table's indexes, as schema.ts declares them, for
// fakeCtx.ts.

export const INDEXES: Record<string, Record<string, string[]>> = {
  assistants: { by_account: ["accountId"] },
  activitySightings: {
    by_account_key: ["accountId", "key", "seenAt"],
    by_account_seen: ["accountId", "seenAt"],
  },
  chatSequence: {
    by_conversation_deleted_seq: ["conversationId", "deleted", "seq"],
    by_conversation_sent: ["conversationId", "sentAt"],
    by_conversation_seq: ["conversationId", "seq"],
    by_message: ["messageId"],
  },
  conversationChanges: { by_conversation: ["conversationId"] },
  conversations: {
    by_conversation: ["conversationId"],
    by_space: ["spaceId"],
    by_space_join_inbox: ["spaceId", "joinShowsInInbox"],
    by_space_pinned: ["spaceId", "pinned", "position"],
    by_space_position: ["spaceId", "position"],
  },
  inboxBumps: { by_conversation: ["conversationId"] },
  inboxEntries: {
    by_account_conversation: ["accountId", "conversationId"],
    by_account_pinned: ["accountId", "pinnedAt"],
    by_account_section_activity: ["accountId", "section", "activityAt"],
    by_account_space: ["accountId", "spaceId"],
    by_conversation: ["conversationId"],
  },
  linkPreviewCache: { by_url: ["url"] },
  linkPreviewWaits: { by_message: ["messageId"], by_url: ["url"] },
  memberEvents: { by_conversation_at: ["conversationId", "at"] },
  members: {
    by_account: ["accountId"],
    by_conversation_account: ["conversationId", "accountId"],
  },
  mentions: {
    by_account_conversation_sent: ["accountId", "conversationId", "sentAt"],
    by_account_sent: ["accountId", "sentAt"],
  },
  searchText: {
    by_conversation_sent: ["conversationId", "position"],
    by_message: ["message"],
    by_vector: ["vector"],
  },
  messages: {
    by_chat_sent: ["conversationId", "threadOnly", "sentAt"],
    by_conversation_sent: ["conversationId", "sentAt"],
    by_message: ["messageId"],
    by_quote_author_conversation_sent: [
      "quote.authorId",
      "conversationId",
      "sentAt",
    ],
    by_quote_author_sent: ["quote.authorId", "sentAt"],
    by_thread_sent: ["threadId", "sentAt"],
  },
  notificationSettings: { by_account: ["accountId"] },
  customEmoji: {
    by_emoji: ["emojiId"],
    by_owner_name: ["owner", "name"],
  },
  quickReactions: { by_account: ["accountId"] },
  pushBadges: { by_account: ["accountId"] },
  prefetchLimits: { by_account: ["accountId"] },
  pushTokens: { by_account: ["accountId"] },
  reactions: {
    by_author_conversation_reacted: [
      "messageAuthorId",
      "conversationId",
      "reactedAt",
    ],
    by_author_reacted: ["messageAuthorId", "reactedAt"],
    by_conversation_reacted: ["conversationId", "reactedAt"],
    by_message: ["messageId"],
    by_message_account: ["messageId", "accountId"],
  },
  sequencing: { by_key: ["key"] },
  readStates: {
    by_conversation_account: ["conversationId", "accountId"],
  },
  readers: {
    by_account_conversation: ["accountId", "conversationId"],
  },
  spaceInviteLinks: { by_code: ["code"], by_space: ["spaceId"] },
  spaceInvites: {
    by_account: ["accountId"],
    by_space_account: ["spaceId", "accountId"],
  },
  spaceRemovals: { by_space_account: ["spaceId", "accountId"] },
  spaceMembers: {
    by_account: ["accountId"],
    by_space_account: ["spaceId", "accountId"],
    by_space_ranked: ["spaceId", "ranked"],
  },
  spaceRoles: {
    by_role: ["roleId"],
    by_space_position: ["spaceId", "position"],
  },
  spaces: { by_space: ["spaceId"] },
  threadMembers: {
    by_account_reply: ["accountId", "lastReplyAt"],
    by_thread_account: ["threadId", "accountId"],
  },
  threads: {
    by_conversation_reply: ["conversationId", "lastReplyAt"],
    by_thread: ["threadId"],
  },
  typing: {
    by_account_conversation: ["accountId", "conversationId"],
    by_conversation: ["conversationId", "typedAt"],
    by_conversation_thread_typed: ["conversationId", "threadId", "typedAt"],
  },
};
