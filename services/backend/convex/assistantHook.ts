import type { PdsRouterMutation } from "@decentralized-convex/server";

import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Chat } from "./agentTools";
import type { BotAccount } from "./botAccounts";
import { replyThread } from "../assistant-threads";
import { autoReplyAccounts } from "../dev-tools";
import { internal } from "./_generated/api";
import { ASSISTANTS, botAddress, field, VERA } from "./botAccounts";
import { mentionsAssistant, startSummon } from "./summonStart";
import { heardInThread, mentionedInThread } from "./threadFollow";

// What starts an assistant's work: the PDS router's `afterMutation`
// (pds.ts) sees every write someone on this PDS makes, and reacts to the
// ones in a direct conversation with an assistant (a reply kept in a
// thread there is answered in that thread, which keeps its own reply
// state, assistant-threads.ts), to messages anywhere else that @mention
// one (summons.ts), and to replies in its threads (summonThreads.ts).
//
// It runs in every PDS mutation and its module loads with every PDS query
// (pds.ts), so it imports only what deciding and scheduling need: the
// replies themselves, and the models, run later in their own functions,
// referenced by name (docs/architecture.md, "Function bundles").

/** How long a reply waits for more messages, so a burst gets one answer. */
const REPLY_DELAY = 1500;

/**
 * The router's `afterMutation` (pds.ts): when an account of this PDS sends a
 * direct message to an assistant, its reply runs after a short pause, in
 * the thread when the message was kept there. A newer message moves the
 * reply later, so it answers them together. A message anywhere else that
 * mentions one gets its answer (summons.ts).
 */
export async function afterPdsMutation(
  ctx: MutationCtx,
  { identity, operation, plugin, value }: PdsRouterMutation,
) {
  if (plugin !== "messages" || !isOwnAccount(identity)) return;
  const type = field(operation, "type");
  const args = field(operation, "args");
  const conversationId = field(args, "conversationId");
  if (typeof conversationId !== "string") return;
  if (!withAssistant(conversationId)) {
    if (type === "send") {
      await summonMentioned(ctx, identity.accountId, conversationId, args);
      await scheduleDevReply(ctx, identity.accountId, conversationId, value);
    }
    return;
  }
  if (type === "editMessage" || type === "deleteMessage") {
    await forgetChangedMessage(ctx, conversationId, operation);
    return;
  }
  if (type !== "send" || identity.accountId === undefined) return;
  await startReply(ctx, conversationId, sentThread(value), identity.accountId);
}

async function scheduleDevReply(
  ctx: MutationCtx,
  accountId: string | undefined,
  conversationId: string,
  value: unknown,
) {
  // The messages component timestamps a new send in this transaction.
  // A retry returns its original timestamp. Scripted bots write directly
  // to the component, so their replies never re-enter this hook.
  if (
    accountId !== undefined &&
    autoReplyAccounts(process.env).includes(accountId) &&
    field(value, "sentAt") === Date.now() &&
    field(value, "conversationId") === conversationId
  ) {
    await ctx.scheduler.runAfter(0, internal.dev.autoReply, {
      accountId,
      conversationId,
      threadId: sentThread(value),
    });
  }
}

/**
 * Vera's assistants work for this PDS's own accounts. A visitor (signed in
 * from another PDS, which the router marks with `home`) gets no replies,
 * summons, or memory.
 */
function isOwnAccount(
  identity: PdsRouterMutation["identity"],
): identity is NonNullable<PdsRouterMutation["identity"]> {
  return identity !== null && identity.home === undefined;
}

/**
 * The thread a sent message is answered in, when it was kept in one
 * (assistant-threads.ts): its original's, even for a reply to a reply.
 */
function sentThread(sent: unknown) {
  const threadId = field(sent, "threadId");
  const thread = replyThread({
    threadId: typeof threadId === "string" ? threadId : undefined,
    threadOnly: field(sent, "threadOnly") === true,
  });
  return thread ?? undefined;
}

/** A direct conversation's two members, or none for any other kind. */
function directMembers(conversationId: string) {
  return conversationId.startsWith("direct:")
    ? conversationId.slice("direct:".length).split(":")
    : [];
}

/** Whether it's someone's direct conversation with an assistant. */
function withAssistant(conversationId: string) {
  const members = directMembers(conversationId);
  return ASSISTANTS.some((bot) => members.includes(botAddress(bot)));
}

/**
 * Answers a message that mentions an assistant (summons.ts); in a thread,
 * the assistant follows it from then on. A reply in a thread that mentions
 * none goes to the thread's gate, in case an assistant follows the thread
 * (summonThreads.ts).
 */
async function summonMentioned(
  ctx: MutationCtx,
  author: string | undefined,
  conversationId: string,
  args: unknown,
) {
  const body = field(args, "body");
  const messageId = field(args, "messageId");
  if (author === undefined) return;
  if (typeof body !== "string" || typeof messageId !== "string") return;
  const threadId = field(args, "threadId");
  const bot = ASSISTANTS.find((candidate) =>
    mentionsAssistant(candidate, body, field(args, "mentions")),
  );
  if (bot === undefined) {
    if (typeof threadId === "string") {
      await heardInThread(ctx, {
        accountId: author,
        conversationId,
        messageId,
        threadId,
      });
    }
    return;
  }
  if (typeof threadId === "string") {
    await mentionedInThread(ctx, bot, {
      accountId: author,
      conversationId,
      messageId,
      threadId,
    });
  }
  await startSummon(ctx, { accountId: author, bot, conversationId, messageId });
}

/** Schedules an assistant's reply to someone's direct message to it. */
async function startReply(
  ctx: MutationCtx,
  conversationId: string,
  threadId: string | undefined,
  author: string,
) {
  const members = directMembers(conversationId);
  if (!members.includes(author)) return;
  const bot = ASSISTANTS.find(
    (candidate) =>
      botAddress(candidate) !== author &&
      members.includes(botAddress(candidate)),
  );
  if (bot === undefined) return;
  await scheduleReply(ctx, {
    accountId: author,
    bot: bot.username,
    conversationId,
    threadId,
    wakeAt: Date.now() + REPLY_DELAY,
  });
}

/** The reply state of a DM with an assistant, or with `threadId`, of that thread. */
export function replyRow(
  ctx: QueryCtx,
  conversationId: string,
  threadId: string | undefined,
) {
  return ctx.db
    .query("botConversations")
    .withIndex("by_conversation", (q) =>
      q.eq("conversationId", conversationId).eq("threadId", threadId),
    )
    .unique();
}

/**
 * Has the assistant reply in a conversation (or with `threadId`, in that
 * thread) at `wakeAt`, optionally with a note from the team (agent.ts
 * `teamNote`). A later call moves the reply later.
 */
export async function scheduleReply(
  ctx: MutationCtx,
  {
    accountId,
    bot,
    conversationId,
    note,
    threadId,
    wakeAt,
  }: {
    accountId: string;
    bot: BotAccount["username"];
    conversationId: string;
    note?: string;
    threadId?: string;
    wakeAt: number;
  },
) {
  const existing = await replyRow(ctx, conversationId, threadId);
  const update = {
    ...(note !== undefined && { note }),
    runId: await scheduleRun(ctx, { conversationId, threadId }, wakeAt),
    waitingSince: undefined,
    wakeAt,
  };
  if (existing === null) {
    await ctx.db.insert("botConversations", {
      ...update,
      accountId,
      bot,
      conversationId,
      ...(threadId !== undefined && { threadId }),
    });
  } else {
    await ctx.db.patch(existing._id, update);
  }
}

/**
 * Schedules the reply that runs at `wakeAt` and returns its ID, which the
 * caller stores as the row's `runId` with that `wakeAt`.
 */
export function scheduleRun(
  ctx: MutationCtx,
  { conversationId, threadId }: Chat,
  wakeAt: number,
) {
  return ctx.scheduler.runAt(wakeAt, internal.agent.run, {
    conversationId,
    ...(threadId !== undefined && { threadId }),
    wakeAt,
  });
}

/**
 * An edited or deleted message in a DM with Vera: its memory passage is
 * rebuilt from what the conversation says now (memory.ts).
 */
async function forgetChangedMessage(
  ctx: MutationCtx,
  conversationId: string,
  operation: unknown,
) {
  if (!conversationId.split(":").includes(botAddress(VERA))) return;
  const messageId = field(field(operation, "args"), "messageId");
  if (typeof messageId !== "string") return;
  await ctx.scheduler.runAfter(0, internal.memoryBuild.rebuild, { messageId });
}
