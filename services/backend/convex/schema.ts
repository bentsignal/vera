import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// The host's own tables. Messages and profiles live in their plugins; these
// hold what Vera's assistant accounts (bots.ts) keep for themselves.

/** How far a bug report has come, in order (see supportReports.ts). */
export const reportStage = v.union(
  v.literal("reported"),
  v.literal("pickedUp"),
  v.literal("inProgress"),
  v.literal("fixed"),
  v.literal("live"),
  v.literal("closed"),
);

/** Vera's assistant accounts by username (bots.ts). */
export const botName = v.literal("vera");

/**
 * `botName` as some tables still hold it: Vera Support answered people
 * until it became part of Vera (mergeSupport.ts). The merge removes
 * support's conversations and limits; its usage stays, for the bill's
 * history.
 */
export const storedBotName = v.union(v.literal("support"), botName);

/** Who may message a bot besides its owner (docs/bot-api.md). */
export const botAccess = v.union(v.literal("anyone"), v.literal("allowed"));

export default defineSchema({
  /**
   * Bot accounts people make and run with their own programs
   * (ownedBots.ts, docs/bot-api.md): who owns each, who may message it,
   * and its token's hash.
   */
  ownedBots: defineTable({
    access: botAccess,
    address: v.string(),
    /** Besides the owner, who may message it and whom it may message. */
    allowed: v.array(v.string()),
    displayName: v.string(),
    /** The newest update's `id` (botUpdates); 0 before the first. */
    lastUpdate: v.number(),
    owner: v.string(),
    /** SHA-256 of its token, hex; none while revoked. */
    tokenHash: v.optional(v.string()),
    tokenIssuedAt: v.optional(v.number()),
  })
    .index("by_address", ["address"])
    .index("by_owner", ["owner"])
    .index("by_token", ["tokenHash"]),
  /** Messages to an owned bot, numbered per bot, kept a week (botApi.ts). */
  botUpdates: defineTable({
    attachments: v.array(
      v.object({
        kind: v.string(),
        name: v.union(v.null(), v.string()),
        url: v.string(),
      }),
    ),
    body: v.string(),
    bot: v.string(),
    conversationId: v.string(),
    from: v.string(),
    id: v.number(),
    messageId: v.string(),
    sentAt: v.number(),
    threadId: v.optional(v.string()),
  }).index("by_bot", ["bot", "id"]),
  /**
   * One per person's DM with an assistant, and one per thread in it (each
   * its own conversation, assistant-threads.ts): when its next reply runs
   * and whether one is running.
   */
  botConversations: defineTable({
    accountId: v.string(),
    /** The newest message of theirs a finished reply has seen. */
    answeredThrough: v.optional(v.number()),
    bot: storedBotName,
    conversationId: v.string(),
    /**
     * Something the team wants the next reply to cover, such as why an
     * issue was closed (supportClosures.ts).
     */
    note: v.optional(v.string()),
    /** The first message the model sees, as of the last reply (assistant-history.ts). */
    historyFrom: v.optional(v.number()),
    /** The last reply's agent.ts `cachedPartHash`. */
    cachedPart: v.optional(v.string()),
    /** A message arrived while a reply was running: answer it next. */
    rerun: v.optional(v.boolean()),
    /** The scheduled reply for `wakeAt`. */
    runId: v.optional(v.id("_scheduled_functions")),
    /** The thread's original message, for a thread's row. */
    threadId: v.optional(v.string()),
    /** The reply running since `runningSince`, to tell if it died (agent.ts `watch`). */
    running: v.optional(v.id("_scheduled_functions")),
    runningSince: v.optional(v.number()),
    /** When the reply started waiting for them to stop typing. */
    waitingSince: v.optional(v.number()),
    /** When the reply to the latest message runs; older wake-ups skip. */
    wakeAt: v.number(),
  }).index("by_conversation", ["conversationId", "threadId"]),
  /**
   * Each message that called an assistant into a conversation by
   * @mentioning it (summons.ts), so it's answered once, and each reply in
   * its thread it answered without one (`heard`, summonThreads.ts). A
   * thread whose original is here is the assistant's.
   */
  botSummons: defineTable({
    /** Who called it: the message's author. */
    accountId: v.string(),
    bot: botName,
    conversationId: v.string(),
    finishedAt: v.optional(v.number()),
    heard: v.optional(v.boolean()),
    messageId: v.string(),
    startedAt: v.optional(v.number()),
  }).index("by_message", ["messageId"]),
  /**
   * A thread an assistant follows (summonThreads.ts): it was mentioned
   * there. The newest reply, and how far the gate has read.
   */
  botThreads: defineTable({
    /** Who wrote the newest reply, whose view of the thread it reads. */
    accountId: v.string(),
    bot: botName,
    /** The newest reply the gate already judged, by when it was sent. */
    checkedThrough: v.optional(v.number()),
    conversationId: v.string(),
    /** Gate decisions here, and what they cost in dollars. */
    gateChecks: v.number(),
    gateCost: v.number(),
    /** The newest reply. */
    messageId: v.string(),
    /** The thread's original. */
    threadId: v.string(),
    /** Since when the read waits for someone typing there. */
    waitingSince: v.optional(v.number()),
    /** When the read runs; older wake-ups skip. None while none waits. */
    wakeAt: v.optional(v.number()),
  }).index("by_thread", ["threadId"]),
  /** What an assistant remembers about one person, at their request. */
  botNotes: defineTable({
    accountId: v.string(),
    bot: botName,
    text: v.string(),
  }).index("by_bot_account", ["bot", "accountId"]),
  /**
   * The app version and device an account last wrote to Vera from,
   * reported by the app, for bug reports. Nothing else about the device.
   */
  clientInfo: defineTable({
    accountId: v.string(),
    appVersion: v.string(),
    channel: v.string(),
    device: v.string(),
    os: v.string(),
    reportedAt: v.number(),
    update: v.string(),
  }).index("by_account", ["accountId"]),
  /**
   * Vera's memory of each conversation: every 10 messages, with an
   * embedding to find it by meaning (memory.ts).
   */
  memoryPassages: defineTable({
    bot: botName,
    conversationId: v.string(),
    embedding: v.array(v.float64()),
    firstSentAt: v.number(),
    lastSentAt: v.number(),
    text: v.string(),
  })
    .index("by_conversation_last", ["conversationId", "lastSentAt"])
    .vectorIndex("by_embedding", {
      dimensions: 512,
      filterFields: ["conversationId"],
      vectorField: "embedding",
    }),
  /** Which passage each message is in, to rebuild it after an edit or delete. */
  memoryLinks: defineTable({
    messageId: v.string(),
    passageId: v.id("memoryPassages"),
  })
    .index("by_message", ["messageId"])
    .index("by_passage", ["passageId"]),
  /** Vera's web searches, kept a day for follow-ups (webSearch.ts). */
  webSearches: defineTable({
    accountId: v.string(),
    conversationId: v.string(),
    question: v.string(),
    results: v.array(
      v.object({
        excerpts: v.array(v.string()),
        publishDate: v.union(v.null(), v.string()),
        title: v.string(),
        url: v.string(),
      }),
    ),
  }).index("by_conversation", ["conversationId"]),
  /** Each person's hourly allowance of each assistant's replies (rateLimits.ts). */
  rateLimits: defineTable({
    accountId: v.string(),
    bot: storedBotName,
    /** At the hourly limit since their last reply (one strike per stretch). */
    limited: v.optional(v.boolean()),
    lockNoticeSent: v.optional(v.boolean()),
    /** Times today they ran the hour dry, and when today's count began. */
    strikes: v.optional(v.number()),
    strikesSince: v.optional(v.number()),
    tokens: v.number(),
    updatedAt: v.number(),
  }).index("by_account", ["accountId", "bot"]),
  /**
   * Each attachment upload started in the last day, for the per-account
   * cap and the size check after it lands (files.ts).
   */
  uploads: defineTable({
    accountId: v.string(),
    /** The real size once checked; until then, what it may grow to. */
    bytes: v.number(),
    checked: v.boolean(),
    kind: v.union(v.literal("image"), v.literal("video"), v.literal("file")),
    oversize: v.optional(v.boolean()),
    /** The object's path in bunny.net Storage; none for Convex storage. */
    path: v.optional(v.string()),
  }).index("by_account", ["accountId"]),
  /** When each authentication budget will be full again (authLimits.ts). */
  authLimits: defineTable({
    key: v.string(),
    fullAt: v.number(),
  })
    .index("by_key", ["key"])
    .index("by_full", ["fullAt"]),
  /** Accounts signed up on each Android user profile (signUpDevices.ts). */
  signUpDevices: defineTable({
    accounts: v.number(),
    /** The phone's Android ID, hashed (sign-up-devices.ts). */
    deviceKey: v.string(),
  }).index("by_device", ["deviceKey"]),
  /**
   * A sign-up whose phone passed the check, until its passkey is made and
   * the account exists, or it expires (signUpDevices.ts).
   */
  signUpClaims: defineTable({
    registrationId: v.optional(v.string()),
    address: v.string(),
    deviceKey: v.string(),
    expiresAt: v.number(),
  })
    .index("by_address", ["address"])
    .index("by_device", ["deviceKey"]),
  /** iPhone sign-ups finish one at a time (signUpDevices.ts). */
  signUpLocks: defineTable({
    owner: v.optional(v.string()),
    expiresAt: v.number(),
    name: v.string(),
  }).index("by_name", ["name"]),
  /** Usernames an operator let past the per-phone limit (signUpDevices.ts). */
  signUpAllowances: defineTable({
    address: v.string(),
    expiresAt: v.number(),
  }).index("by_address", ["address"]),
  /** Each person's allowance of messages to send (sendLimits.ts). */
  sendLimits: defineTable({
    accountId: v.string(),
    tokens: v.number(),
    updatedAt: v.number(),
  }).index("by_account", ["accountId"]),
  /**
   * Each other server's allowance for its visitors' messages, by domain
   * (sendLimits.ts).
   */
  domainSendLimits: defineTable({
    domain: v.string(),
    tokens: v.number(),
    updatedAt: v.number(),
  }).index("by_domain", ["domain"]),
  /** What each assistant reply cost, for keeping an eye on the bill (usage.ts). */
  assistantUsage: defineTable({
    accountId: v.string(),
    bot: storedBotName,
    /** Dollars, as the AI Gateway reports them, plus Parallel's search fee. */
    cost: v.number(),
    inputTokens: v.number(),
    /** Of `inputTokens`, those read from the provider's prompt cache. */
    cachedInputTokens: v.optional(v.number()),
    /**
     * Whether the instructions or tools changed since the conversation's
     * last reply (usage.ts `record`); unset on its first.
     */
    cachedPartChanged: v.optional(v.boolean()),
    memoryLookups: v.number(),
    ms: v.number(),
    outputTokens: v.number(),
    searches: v.number(),
    steps: v.number(),
  }).index("by_bot", ["bot"]),
  /** Photos converted for assistants to see (assistantImages.ts), by their URL. */
  assistantImages: defineTable({
    source: v.string(),
    /** The JPEG; none when it couldn't be converted. */
    storageId: v.optional(v.id("_storage")),
  }).index("by_source", ["source"]),
  /** Each person's device time zone, from the app, for assistants' sense of time. */
  timeZones: defineTable({
    accountId: v.string(),
    timeZone: v.string(),
  }).index("by_account", ["accountId"]),
  /** What support knows about someone who reports bugs. */
  supportReporters: defineTable({
    accountId: v.string(),
    /** Whether they want technical details (GitHub links); unknown until asked. */
    developer: v.optional(v.boolean()),
    /** When Vera told them reports are public (supportAgent.ts `privacyNotice`). */
    noticeSharedAt: v.optional(v.number()),
  }).index("by_account", ["accountId"]),
  /**
   * A bug someone reported to support, and its GitHub issue: one per
   * person following it, whether they reported it first or after
   * (`bug`).
   */
  bugReports: defineTable({
    accountId: v.string(),
    /**
     * Unused: the ID of a row in the old known-bugs copy of GitHub's
     * issues, which is gone. `supportReports:forgetKnownBugs` clears it
     * (docs/next-release.md), and then it can go.
     */
    bug: v.optional(v.string()),
    conversationId: v.string(),
    /** The commit that fixed it and what it needs to reach people. */
    fix: v.optional(
      v.object({
        app: v.boolean(),
        backend: v.boolean(),
        native: v.optional(v.boolean()),
        sha: v.string(),
      }),
    ),
    issueNumber: v.optional(v.number()),
    issueUrl: v.optional(v.string()),
    /** The latest stage the reporter has heard about. */
    notifiedStage: reportStage,
    pullRequest: v.optional(v.object({ number: v.number(), url: v.string() })),
    stage: reportStage,
    /** A short, plain description for messages to the reporter. */
    summary: v.string(),
    title: v.string(),
    /** Still followed on GitHub (not live or closed yet). */
    tracking: v.boolean(),
  })
    .index("by_account", ["accountId"])
    .index("by_issue", ["issueNumber"])
    .index("by_tracking", ["tracking"]),
});
