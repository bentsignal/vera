import type { BotErrorCode } from "../bot-rules";
import {
  bearerToken,
  BOT_ERROR_STATUS,
  hashBotToken,
  parseBotSend,
  updatesParams,
} from "../bot-rules";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { field } from "./botAccounts";

// The bot API's HTTP endpoints (docs/bot-api.md). Each finds the bot by
// its token's hash and does the work in one internal function (botApi.ts),
// which checks the token again in the same transaction, so a token revoked
// mid-request stops at once.

const JSON_HEADERS = { "Content-Type": "application/json" };

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), { headers: JSON_HEADERS, status });
}

function failure(code: BotErrorCode, message: string, retryAfterMs?: number) {
  return json(
    {
      error: {
        code,
        message,
        ...(retryAfterMs !== undefined && { retryAfterMs }),
      },
    },
    BOT_ERROR_STATUS[code],
  );
}

type Answer =
  | { ok: true; value: unknown }
  | {
      error: { code: BotErrorCode; message: string; retryAfterMs?: number };
      ok: false;
    };

function respond(answer: Answer) {
  return answer.ok
    ? json(answer.value)
    : failure(
        answer.error.code,
        answer.error.message,
        answer.error.retryAfterMs,
      );
}

/** The request's token's hash, or the 401 to answer with. */
async function tokenHashOf(request: Request) {
  const token = bearerToken(request.headers.get("Authorization"));
  if (token === null) {
    return failure(
      "TOKEN_INVALID",
      "Send the bot's token: Authorization: Bearer vbot_…",
    );
  }
  return hashBotToken(token);
}

async function bodyOf(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const botMe = httpAction(async (ctx, request) => {
  const tokenHash = await tokenHashOf(request);
  if (tokenHash instanceof Response) return tokenHash;
  return respond(await ctx.runQuery(internal.botApi.me, { tokenHash }));
});

/** The first check comes back after this, then each a little later. */
const FIRST_RECHECK_MS = 500;
const LONGEST_RECHECK_MS = 2000;

/**
 * A long poll: answers as soon as the bot has updates after `after`, or
 * with none after `wait` seconds. It rechecks every half second at first,
 * slowing to every two seconds, so an idle bot costs about a dozen
 * queries a request.
 */
export const botUpdates = httpAction(async (ctx, request) => {
  const tokenHash = await tokenHashOf(request);
  if (tokenHash instanceof Response) return tokenHash;
  const params = updatesParams(new URL(request.url).searchParams);
  if (params === null) {
    return failure(
      "INVALID_REQUEST",
      "`after` is a whole number of 0 or more, and `wait` 0 to 25 seconds.",
    );
  }
  const { after, waitMs } = params;
  const deadline = Date.now() + waitMs;
  let delay = FIRST_RECHECK_MS;
  for (;;) {
    const answer = await ctx.runQuery(internal.botApi.updates, {
      after,
      tokenHash,
    });
    const left = deadline - Date.now();
    if (!answer.ok || answer.value.updates.length > 0 || left <= 0) {
      return respond(answer);
    }
    await sleep(Math.min(delay, left));
    delay = Math.min(delay * 1.5, LONGEST_RECHECK_MS);
  }
});

export const botMessages = httpAction(async (ctx, request) => {
  const tokenHash = await tokenHashOf(request);
  if (tokenHash instanceof Response) return tokenHash;
  const send = parseBotSend(await bodyOf(request));
  if (send === null) {
    return failure(
      "INVALID_REQUEST",
      "Send `body` (1 to 4,000 characters) and one of `to` or `conversationId`; `messageId` is a UUID.",
    );
  }
  return respond(
    await ctx.runMutation(internal.botApi.send, { ...send, tokenHash }),
  );
});

export const botTyping = httpAction(async (ctx, request) => {
  const tokenHash = await tokenHashOf(request);
  if (tokenHash instanceof Response) return tokenHash;
  const body = await bodyOf(request);
  const conversationId = field(body, "conversationId");
  const typing = field(body, "typing");
  if (typeof conversationId !== "string" || typeof typing !== "boolean") {
    return failure(
      "INVALID_REQUEST",
      "Send `conversationId` and `typing` (true or false).",
    );
  }
  return respond(
    await ctx.runMutation(internal.botApi.typing, {
      conversationId,
      tokenHash,
      typing,
    }),
  );
});

export const botNotFound = httpAction(() =>
  Promise.resolve(
    failure("NOT_FOUND", "No such bot API endpoint (docs/bot-api.md)."),
  ),
);
