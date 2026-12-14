import type {
  PdsRouterMutation,
  PdsRouterMutationRequest,
} from "@decentralized-convex/server";
import { ConvexError } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { mayMessageBot, otherMember } from "../bot-rules";
import { field } from "./botAccounts";

// What the PDS router does for bot accounts people own (ownedBots.ts,
// docs/bot-api.md): refuses a message, or a new conversation, that the
// bot's owner doesn't allow, and keeps bots out of groups and spaces
// (`gateBots`, before a write); and records each message to a bot as an
// update its program reads (`deliverToBots`, after one). The router runs
// both on every write, so this reads one row at most and imports nothing
// heavy (docs/architecture.md, "Function bundles").

/** The owned bot with this address, or null for anyone else. */
export function ownedBot(ctx: Pick<QueryCtx, "db">, address: string) {
  return ctx.db
    .query("ownedBots")
    .withIndex("by_address", (q) => q.eq("address", address))
    .unique();
}

/** Writes that add people to a group or space, each with `members`. */
const ADDS_MEMBERS = new Set([
  "addGroupMembers",
  "addSpaceMembers",
  "createGroup",
  "inviteToSpace",
]);

function refuse(code: "BOT_DIRECT_ONLY" | "BOT_NOT_ALLOWED"): never {
  throw new ConvexError({ code });
}

/**
 * The router's `beforeMutation` for bots: a person may open a
 * conversation with a bot, or message it, only when its owner allows them
 * (`BOT_NOT_ALLOWED`); visitors from other servers never can. Nobody can
 * add a bot to a group or space (`BOT_DIRECT_ONLY`).
 */
export async function gateBots(
  ctx: MutationCtx,
  { identity, operation, plugin }: PdsRouterMutationRequest,
) {
  if (plugin !== "messages" || identity === null) return;
  const type = String(field(operation, "type"));
  const args = field(operation, "args");
  if (ADDS_MEMBERS.has(type)) {
    await refuseBotMembers(ctx, field(args, "members"));
    return;
  }
  const sender = senderOf(identity);
  if (sender === null) return;
  const target = writesTo(type, args, sender);
  const bot = target === null ? null : await ownedBot(ctx, target);
  if (bot === null) return;
  if (identity.home !== undefined || !mayMessageBot(bot, sender)) {
    refuse("BOT_NOT_ALLOWED");
  }
}

/** The writer's address, as the Messages plugin reads it, or null. */
function senderOf(identity: { accountId?: string; email?: string }) {
  return (identity.accountId ?? identity.email)?.trim().toLowerCase() ?? null;
}

/** Refuses a group or space write that would add a bot. */
async function refuseBotMembers(ctx: MutationCtx, members: unknown) {
  if (!Array.isArray(members)) return;
  for (const member of members) {
    if (typeof member !== "string") continue;
    if ((await ownedBot(ctx, member.trim().toLowerCase())) !== null) {
      refuse("BOT_DIRECT_ONLY");
    }
  }
}

/**
 * Who a direct write reaches: the account a conversation is opened with,
 * or the other member of a direct conversation sent to. Null otherwise.
 */
function writesTo(type: string, args: unknown, sender: string) {
  if (type === "openDirect") {
    const accountId = field(args, "accountId");
    return typeof accountId === "string"
      ? accountId.trim().toLowerCase()
      : null;
  }
  if (type === "send") {
    const conversationId = field(args, "conversationId");
    return typeof conversationId === "string"
      ? otherMember(conversationId, sender)
      : null;
  }
  return null;
}

/**
 * The router's `afterMutation` for bots: a message someone on this PDS
 * sent to a bot becomes the bot's next update. A retried send returns the
 * message it first sent, with its first time, and isn't recorded again.
 */
export async function deliverToBots(
  ctx: MutationCtx,
  { identity, operation, plugin, value }: PdsRouterMutation,
) {
  if (plugin !== "messages" || identity === null) return;
  if (identity.home !== undefined) return;
  if (field(operation, "type") !== "send") return;
  const conversationId = field(value, "conversationId");
  const authorId = field(value, "authorId");
  if (typeof conversationId !== "string" || typeof authorId !== "string") {
    return;
  }
  if (field(value, "sentAt") !== Date.now()) return;
  const target = otherMember(conversationId, authorId);
  if (target === null) return;
  const bot = await ownedBot(ctx, target);
  if (bot !== null) await recordUpdate(ctx, bot, value);
}

/** Records a message to `bot` as its next update. */
export async function recordUpdate(
  ctx: MutationCtx,
  bot: Doc<"ownedBots">,
  message: unknown,
) {
  const conversationId = field(message, "conversationId");
  const messageId = field(message, "messageId");
  const from = field(message, "authorId");
  const sentAt = field(message, "sentAt");
  const body = field(message, "body");
  const threadId = field(message, "threadId");
  if (
    typeof conversationId !== "string" ||
    typeof messageId !== "string" ||
    typeof from !== "string" ||
    typeof sentAt !== "number" ||
    typeof body !== "string"
  ) {
    return;
  }
  const id = bot.lastUpdate + 1;
  await ctx.db.patch(bot._id, { lastUpdate: id });
  await ctx.db.insert("botUpdates", {
    attachments: attachmentsOf(field(message, "attachments")),
    body,
    bot: bot.address,
    conversationId,
    from,
    id,
    messageId,
    sentAt,
    ...(typeof threadId === "string" && { threadId }),
  });
}

function attachmentsOf(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((attachment: unknown) => {
    const kind = field(attachment, "kind");
    const url = field(attachment, "url");
    const name = field(attachment, "name");
    return typeof kind === "string" && typeof url === "string"
      ? [{ kind, name: typeof name === "string" ? name : null, url }]
      : [];
  });
}
