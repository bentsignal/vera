import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { ConversationAccess } from "./model.ts";

// How far each account has read each conversation (`readStates`), apart
// from its member row, which every query in the conversation reads.

function readStateOf(ctx: QueryCtx, conversationId: string, accountId: string) {
  return ctx.db
    .query("readStates")
    .withIndex("by_conversation_account", (index) =>
      index.eq("conversationId", conversationId).eq("accountId", accountId),
    )
    .unique();
}

/** An account's place in a conversation. */
export interface ReadPlace {
  /** Whether the account marked it unread, and hasn't read it since. */
  readonly markedUnread: boolean;
  readonly readAt: number;
}

/**
 * The account's place in the conversation, given how far it had read
 * before `readStates` (see `readBefore`).
 */
export async function readPlace(
  ctx: QueryCtx,
  conversationId: string,
  accountId: string,
  readBefore: number,
): Promise<ReadPlace> {
  const state = await readStateOf(ctx, conversationId, accountId);
  return {
    markedUnread: state?.markedUnread === true,
    readAt: Math.max(state?.lastReadAt ?? 0, readBefore),
  };
}

/** How far the account has read the conversation. */
export async function readPosition(
  ctx: QueryCtx,
  access: ConversationAccess,
  accountId: string,
) {
  const { conversationId } = access.conversation;
  return (await readPlace(ctx, conversationId, accountId, access.readBefore))
    .readAt;
}

/** What shows as unread: at least one while it's marked unread. */
export function shownUnread(unread: number, markedUnread: boolean) {
  return markedUnread ? Math.max(unread, 1) : unread;
}

/**
 * Moves how far the account has read the conversation up to `readAt`,
 * which also ends its being marked unread.
 * Its own row, so moving it reruns only queries that show read state, and
 * two people reading or sending at once never touch the same document.
 */
export async function markReadUpTo(
  ctx: MutationCtx,
  access: ConversationAccess,
  accountId: string,
  readAt: number,
) {
  const { conversationId } = access.conversation;
  const state = await readStateOf(ctx, conversationId, accountId);
  const before = Math.max(state?.lastReadAt ?? 0, access.readBefore);
  if (readAt <= before && state?.markedUnread !== true) return;
  if (state === null) {
    await ctx.db.insert("readStates", {
      accountId,
      conversationId,
      lastReadAt: readAt,
    });
  } else {
    await ctx.db.patch(state._id, {
      lastReadAt: Math.max(readAt, before),
      ...(state.markedUnread === true ? { markedUnread: undefined } : {}),
    });
  }
}

/**
 * Marks the conversation unread until the account next reads it. How far
 * it has read stays, so nothing it has seen counts as new again.
 */
export async function setMarkedUnread(
  ctx: MutationCtx,
  access: ConversationAccess,
  accountId: string,
) {
  const { conversationId } = access.conversation;
  const state = await readStateOf(ctx, conversationId, accountId);
  if (state === null) {
    await ctx.db.insert("readStates", {
      accountId,
      conversationId,
      lastReadAt: access.readBefore,
      markedUnread: true,
    });
  } else if (state.markedUnread !== true) {
    await ctx.db.patch(state._id, { markedUnread: true });
  }
}
