import type { FunctionArgs } from "convex/server";
import { DECENTRALIZED_CONVEX_VERSION } from "@decentralized-convex/core";
import { directConversationId } from "@decentralized-convex/messages";
import { ConvexError, v } from "convex/values";

import type { BotErrorCode } from "../bot-rules";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import {
  botErrorCode,
  contactsOf,
  domainOf,
  MAX_UPDATES,
  mayBotStart,
  mayMessageBot,
  otherMember,
  UPDATE_LIFETIME_MS,
} from "../bot-rules";
import { components, internal } from "./_generated/api";
import { internalMutation, internalQuery } from "./_generated/server";
import { field } from "./botAccounts";
import { ownedBot, recordUpdate } from "./botGate";
import { limitSends } from "./sendLimits";

// What a bot's program can do through the bot API (botHttp.ts,
// docs/bot-api.md), each found by its token's hash: read its updates, send
// a message, show it's typing. It acts through the Messages plugin as
// itself, like Vera's own accounts do (bots.ts), and only in direct
// conversations its owner's rules allow.

const request = {
  lastChanged: DECENTRALIZED_CONVEX_VERSION,
  version: DECENTRALIZED_CONVEX_VERSION,
} as const;

type MessagesMutation = FunctionArgs<
  typeof components.messages.dispatcher.dispatchMutation
>["operation"];

/** How a bot appears to the plugins it acts through. */
export function ownedBotIdentity(
  bot: Pick<Doc<"ownedBots">, "address" | "displayName">,
) {
  return {
    accountId: bot.address,
    issuer: "vera-owned-bot",
    name: bot.displayName,
    subject: bot.address,
    tokenIdentifier: `vera-owned-bot|${bot.address}`,
  };
}

export function mutateAsOwnedBot(
  ctx: MutationCtx,
  bot: Pick<Doc<"ownedBots">, "address" | "displayName">,
  operation: MessagesMutation,
) {
  return ctx.runMutation(components.messages.dispatcher.dispatchMutation, {
    ...request,
    identity: ownedBotIdentity(bot),
    operation,
  });
}

function byToken(ctx: Pick<QueryCtx, "db">, tokenHash: string) {
  return ctx.db
    .query("ownedBots")
    .withIndex("by_token", (q) => q.eq("tokenHash", tokenHash))
    .unique();
}

function problem(code: BotErrorCode, message: string, retryAfterMs?: number) {
  return {
    error: {
      code,
      message,
      ...(retryAfterMs !== undefined && { retryAfterMs }),
    },
    ok: false as const,
  };
}

function TOKEN_INVALID() {
  return problem(
    "TOKEN_INVALID",
    "The token was revoked or replaced, or never existed.",
  );
}

/** `GET /bots/v1/me`: who the bot is, and its newest update. */
export const me = internalQuery({
  args: { tokenHash: v.string() },
  handler: async (ctx, { tokenHash }) => {
    const bot = await byToken(ctx, tokenHash);
    if (bot === null) return TOKEN_INVALID();
    return {
      ok: true as const,
      value: {
        access: bot.access,
        address: bot.address,
        allowed: contactsOf(bot),
        cursor: bot.lastUpdate,
        displayName: bot.displayName,
        owner: bot.owner,
      },
    };
  },
});

/** The bot's updates after `after`, oldest first, up to `MAX_UPDATES`. */
export const updates = internalQuery({
  args: { after: v.number(), tokenHash: v.string() },
  handler: async (ctx, { after, tokenHash }) => {
    const bot = await byToken(ctx, tokenHash);
    if (bot === null) return TOKEN_INVALID();
    const rows = await ctx.db
      .query("botUpdates")
      .withIndex("by_bot", (q) => q.eq("bot", bot.address).gt("id", after))
      .take(MAX_UPDATES);
    return {
      ok: true as const,
      value: {
        cursor: rows.at(-1)?.id ?? after,
        updates: rows.map((row) => ({
          id: row.id,
          message: {
            attachments: row.attachments,
            body: row.body,
            conversationId: row.conversationId,
            from: row.from,
            messageId: row.messageId,
            sentAt: row.sentAt,
            threadId: row.threadId ?? null,
          },
          type: "message" as const,
        })),
      },
    };
  },
});

/**
 * Whom the bot would be writing to, if it may: the other member of the
 * direct conversation named by `to` or `conversationId`. Bots write only
 * to people their owner's rules let message them, and only on their own
 * server; a bot that writes to another bot needs that bot's leave too.
 */
async function recipient(
  ctx: MutationCtx,
  bot: Doc<"ownedBots">,
  { conversationId, to }: { conversationId?: string; to?: string },
) {
  const other =
    to ??
    (conversationId === undefined
      ? null
      : otherMember(conversationId, bot.address));
  if (other === null || other === bot.address) {
    return problem(
      "CONVERSATION_NOT_FOUND",
      "Bots write only in their own direct conversations.",
    );
  }
  if (domainOf(other) !== domainOf(bot.address) || !mayMessageBot(bot, other)) {
    return problem("NOT_ALLOWED", `This bot may not write to ${other}.`);
  }
  const otherBot = await ownedBot(ctx, other);
  if (otherBot !== null && !mayMessageBot(otherBot, bot.address)) {
    return problem(
      "NOT_ALLOWED",
      `${other} doesn't take messages from this bot.`,
    );
  }
  return { ok: true as const, other, otherBot };
}

/** A failure the Messages plugin or the send limit reported, for the API. */
function refused(error: unknown) {
  if (!(error instanceof ConvexError)) throw error;
  const code = field(error.data, "code");
  const retryAfterMs = field(error.data, "retryAfterMs");
  const mapped = botErrorCode(code);
  if (mapped === "INTERNAL") throw error;
  return problem(
    mapped,
    typeof code === "string" ? code : mapped,
    typeof retryAfterMs === "number" ? retryAfterMs : undefined,
  );
}

/** `POST /bots/v1/messages`. */
export const send = internalMutation({
  args: {
    body: v.string(),
    conversationId: v.optional(v.string()),
    messageId: v.optional(v.string()),
    threadId: v.optional(v.string()),
    to: v.optional(v.string()),
    tokenHash: v.string(),
  },
  handler: async (ctx, args) => {
    const bot = await byToken(ctx, args.tokenHash);
    if (bot === null) return TOKEN_INVALID();
    const target = await recipient(ctx, bot, args);
    if (!target.ok) return target;
    const conversationId = directConversationId(bot.address, target.other);
    const messageId = args.messageId ?? crypto.randomUUID();
    try {
      await limitSends(ctx, {
        identity: ownedBotIdentity(bot),
        operation: { type: "send" },
        plugin: "messages",
      });
      if (mayBotStart(bot, target.other)) {
        await mutateAsOwnedBot(ctx, bot, {
          args: { accountId: target.other },
          type: "openDirect",
        });
      }
      const response = await mutateAsOwnedBot(ctx, bot, {
        args: {
          attachments: [],
          body: args.body,
          conversationId,
          messageId,
          ...(args.threadId !== undefined && {
            threadId: args.threadId,
            threadOnly: true,
          }),
        },
        type: "send",
      });
      if (response.type !== "send") throw new Error("Unexpected response");
      const sent = response.value;
      // A retry returns the first send, with its own time: recorded then.
      if (target.otherBot !== null && sent.sentAt === Date.now()) {
        await recordUpdate(ctx, target.otherBot, sent);
      }
      return {
        ok: true as const,
        value: {
          conversationId: sent.conversationId,
          messageId: sent.messageId,
          sentAt: sent.sentAt,
        },
      };
    } catch (error) {
      return refused(error);
    }
  },
});

/** `POST /bots/v1/typing`. */
export const typing = internalMutation({
  args: {
    conversationId: v.string(),
    tokenHash: v.string(),
    typing: v.boolean(),
  },
  handler: async (ctx, args) => {
    const bot = await byToken(ctx, args.tokenHash);
    if (bot === null) return TOKEN_INVALID();
    const target = await recipient(ctx, bot, args);
    if (!target.ok) return target;
    try {
      await mutateAsOwnedBot(ctx, bot, {
        args: { conversationId: args.conversationId, typing: args.typing },
        type: "setTyping",
      });
      return { ok: true as const, value: {} };
    } catch (error) {
      return refused(error);
    }
  },
});

/** Drops updates older than `UPDATE_LIFETIME_MS`, a batch at a time (crons.ts). */
export const clearOld = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query("botUpdates")
      .withIndex("by_creation_time", (q) =>
        q.lt("_creationTime", Date.now() - UPDATE_LIFETIME_MS),
      )
      .take(500);
    for (const row of old) await ctx.db.delete(row._id);
    if (old.length === 500) {
      await ctx.scheduler.runAfter(0, internal.botApi.clearOld, {});
    }
  },
});
