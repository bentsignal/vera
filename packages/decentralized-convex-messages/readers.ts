import type { OperationArgs } from "@decentralized-convex/plugin";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { messagesProtocol } from "./protocol.ts";
import { fail, findAccess, requireAccess } from "./model.ts";
import { READING_TIMEOUT } from "./protocol.ts";
import { readPosition } from "./readStates.ts";
import { threadMember, threadRow } from "./threads.ts";

// Who has a conversation (or a thread in it) on screen right now, as their
// app says (`setReading`). The app shows a new message there before its
// push arrives, and someone who reads it and puts the app away a moment
// later would otherwise get a push for what they just read. Their push
// waits for a read mark instead (`pushPlan`, notifications.ts).

type Args = OperationArgs<(typeof messagesProtocol)["mutations"]["setReading"]>;

/**
 * A `setReading` for the same place this soon after the last one changes
 * nothing, so a chat left open doesn't write on every report.
 */
const MIN_REFRESH_MS = 30_000;

/**
 * A move to another place (the chat, or one of its threads) this soon
 * after the last write waits for the app's next report, so going back
 * and forth writes at most this often.
 */
const MIN_MOVE_MS = 2_000;

/** The longest thread ID `setReading` takes. */
const MAX_THREAD_ID_LENGTH = 320;

function readerRow(ctx: QueryCtx, accountId: string, conversationId: string) {
  return ctx.db
    .query("readers")
    .withIndex("by_account_conversation", (index) =>
      index.eq("accountId", accountId).eq("conversationId", conversationId),
    )
    .unique();
}

/** Notes that the caller has the conversation, or a thread in it, on screen. */
export async function setReading(
  ctx: MutationCtx,
  self: string,
  { conversationId, threadId }: Args,
) {
  await requireAccess(ctx, conversationId, self);
  if (threadId !== undefined) {
    if (threadId.length > MAX_THREAD_ID_LENGTH) fail("INVALID_THREAD");
    // A thread this PDS stores must be in the conversation. One it
    // doesn't (no replies here yet) can't be checked, and is taken as is.
    const thread = await threadRow(ctx, threadId);
    if (thread !== null && thread.conversationId !== conversationId) {
      fail("INVALID_THREAD");
    }
  }
  const now = Date.now();
  const existing = await readerRow(ctx, self, conversationId);
  if (existing === null) {
    await ctx.db.insert("readers", {
      accountId: self,
      at: now,
      conversationId,
      threadId,
    });
  } else if (
    existing.at <= now - MIN_REFRESH_MS ||
    (existing.threadId !== threadId && existing.at <= now - MIN_MOVE_MS)
  ) {
    await ctx.db.patch(existing._id, { at: now, threadId });
  }
  return null;
}

/**
 * Whether the account has the message's place on screen: its thread for
 * a reply kept there, otherwise its conversation.
 */
async function isReading(
  ctx: QueryCtx,
  message: Doc<"messages">,
  accountId: string,
  now: number,
) {
  const row = await readerRow(ctx, accountId, message.conversationId);
  const place = message.threadOnly === true ? message.threadId : undefined;
  return (
    row !== null && row.threadId === place && row.at > now - READING_TIMEOUT
  );
}

/** Whether the account has marked the message read where it shows. */
export async function hasRead(
  ctx: QueryCtx,
  message: Doc<"messages">,
  accountId: string,
) {
  if (message.threadOnly === true && message.threadId !== undefined) {
    const member = await threadMember(ctx, message.threadId, accountId);
    return member !== null && member.lastReadAt >= message.sentAt;
  }
  const access = await findAccess(ctx, message.conversationId, accountId);
  if (access === null) return false;
  return (await readPosition(ctx, access, accountId)) >= message.sentAt;
}

/**
 * When each listener's push for a message goes: `now`, `hold` (they have
 * its conversation on screen, so it waits for them to read it), or `skip`
 * (they've read it). `held` is the second look, once the hold is over:
 * only those accounts, sent unless they read it meanwhile.
 *
 * Read marks count only for accounts whose app says what's on screen:
 * apps from before `setReading` can mark read in the background, which
 * mustn't cost anyone a push.
 */
export async function pushPlan(
  ctx: QueryCtx,
  message: Doc<"messages">,
  accountIds: readonly string[],
  held: readonly string[] | undefined,
) {
  const now = Date.now();
  const plan = new Map<string, "hold" | "now" | "skip">();
  for (const accountId of accountIds) {
    if (held !== undefined) {
      if (!held.includes(accountId)) continue;
      plan.set(
        accountId,
        (await hasRead(ctx, message, accountId)) ? "skip" : "now",
      );
    } else if (await isReading(ctx, message, accountId, now)) {
      plan.set(
        accountId,
        (await hasRead(ctx, message, accountId)) ? "skip" : "hold",
      );
    } else {
      plan.set(accountId, "now");
    }
  }
  return plan;
}
