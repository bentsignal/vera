import assert from "node:assert/strict";
import test from "node:test";

import type { BotRules } from "./bot-rules.ts";
import {
  bearerToken,
  botDisplayName,
  botErrorCode,
  botUsernameProblem,
  contactsOf,
  directMembers,
  hashBotToken,
  MAX_WAIT_SECONDS,
  mayBotStart,
  mayMessageBot,
  newBotToken,
  otherMember,
  parseBotSend,
  updatesParams,
} from "./bot-rules.ts";

const BOT = "assistant_bot@vera.chat";
const OWNER = "shawn@vera.chat";
const FRIEND = "maya@vera.chat";
const STRANGER = "leo@vera.chat";

function bot(overrides: Partial<BotRules> = {}): BotRules {
  return {
    access: "allowed",
    address: BOT,
    allowed: [],
    owner: OWNER,
    ...overrides,
  };
}

void test("only the owner and allowed accounts reach a bot by default", () => {
  const rules = bot({ allowed: [FRIEND] });
  assert.equal(mayMessageBot(rules, OWNER), true);
  assert.equal(mayMessageBot(rules, FRIEND), true);
  assert.equal(mayMessageBot(rules, STRANGER), false);
});

void test("anyone can message an open bot, but it starts conversations only with its contacts", () => {
  const rules = bot({ access: "anyone" });
  assert.equal(mayMessageBot(rules, STRANGER), true);
  assert.equal(mayBotStart(rules, STRANGER), false);
  assert.equal(mayBotStart(rules, OWNER), true);
});

void test("the owner is always a contact, once", () => {
  assert.deepEqual(contactsOf(bot({ allowed: [OWNER, FRIEND] })), [
    OWNER,
    FRIEND,
  ]);
});

void test("bot usernames end in bot and use the address characters", () => {
  assert.equal(botUsernameProblem("assistant_bot"), null);
  assert.equal(botUsernameProblem("homebot"), null);
  assert.equal(botUsernameProblem("assistant"), "BOT_USERNAME_SUFFIX");
  assert.equal(botUsernameProblem("bo"), "INVALID_USERNAME");
  assert.equal(botUsernameProblem("Shawn-Bot"), "INVALID_USERNAME");
  assert.equal(botUsernameProblem(`${"a".repeat(30)}bot`), "INVALID_USERNAME");
});

void test("display names are trimmed and limited", () => {
  assert.equal(botDisplayName("  Assistant "), "Assistant");
  assert.equal(botDisplayName("   "), null);
  assert.equal(botDisplayName("x".repeat(81)), null);
});

void test("tokens are long, random, and kept only as a hash", async () => {
  const first = newBotToken();
  const second = newBotToken();
  assert.match(first, /^vbot_[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
  const hash = await hashBotToken(first);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(await hashBotToken(first), hash);
  assert.notEqual(await hashBotToken(second), hash);
});

void test("the token comes only from a Bearer header with the bot prefix", () => {
  const token = newBotToken();
  assert.equal(bearerToken(`Bearer ${token}`), token);
  assert.equal(bearerToken(`bearer ${token}`), token);
  assert.equal(bearerToken(token), null);
  assert.equal(bearerToken("Bearer eyJhbGciOi.session.jwt"), null);
  assert.equal(bearerToken(null), null);
});

void test("a direct conversation's other member", () => {
  const conversationId = `direct:${BOT}:${OWNER}`;
  assert.deepEqual(directMembers(conversationId), [BOT, OWNER]);
  assert.equal(otherMember(conversationId, BOT), OWNER);
  assert.equal(otherMember(conversationId, OWNER), BOT);
  assert.equal(otherMember(conversationId, STRANGER), null);
  assert.equal(otherMember(`group:${OWNER}:abc`, OWNER), null);
});

void test("updates wait at most 25 seconds and start after a cursor", () => {
  assert.deepEqual(updatesParams(new URLSearchParams("")), {
    after: 0,
    waitMs: MAX_WAIT_SECONDS * 1000,
  });
  assert.deepEqual(updatesParams(new URLSearchParams("after=41&wait=5")), {
    after: 41,
    waitMs: 5000,
  });
  assert.equal(
    updatesParams(new URLSearchParams("wait=600"))?.waitMs,
    MAX_WAIT_SECONDS * 1000,
  );
  assert.equal(updatesParams(new URLSearchParams("after=-1")), null);
  assert.equal(updatesParams(new URLSearchParams("after=x")), null);
  assert.equal(updatesParams(new URLSearchParams("after=1.5")), null);
});

void test("a send names one recipient and a body", () => {
  assert.deepEqual(parseBotSend({ body: " hi ", to: "Shawn@Vera.chat" }), {
    body: "hi",
    to: "shawn@vera.chat",
  });
  const messageId = "9A3E5B2C-1111-4222-8333-444455556666";
  assert.deepEqual(
    parseBotSend({
      body: "done",
      conversationId: `direct:${BOT}:${OWNER}`,
      messageId,
      threadId: "t1",
    }),
    {
      body: "done",
      conversationId: `direct:${BOT}:${OWNER}`,
      messageId: messageId.toLowerCase(),
      threadId: "t1",
    },
  );
  assert.equal(parseBotSend({ body: "hi" }), null);
  assert.equal(
    parseBotSend({ body: "hi", conversationId: "c", to: OWNER }),
    null,
  );
  assert.equal(parseBotSend({ body: "   ", to: OWNER }), null);
  assert.equal(parseBotSend({ body: "x".repeat(4001), to: OWNER }), null);
  assert.equal(parseBotSend({ body: "hi", messageId: "1", to: OWNER }), null);
  assert.equal(parseBotSend(null), null);
  assert.equal(parseBotSend({ body: 5, to: OWNER }), null);
});

void test("plugin errors map to the API's codes", () => {
  assert.equal(
    botErrorCode("CONVERSATION_NOT_FOUND"),
    "CONVERSATION_NOT_FOUND",
  );
  assert.equal(botErrorCode("RATE_LIMITED"), "RATE_LIMITED");
  assert.equal(botErrorCode("INVALID_MESSAGE_BODY"), "INVALID_REQUEST");
  assert.equal(botErrorCode("BOT_NOT_ALLOWED"), "NOT_ALLOWED");
  assert.equal(botErrorCode("SOMETHING_ELSE"), "INTERNAL");
});
