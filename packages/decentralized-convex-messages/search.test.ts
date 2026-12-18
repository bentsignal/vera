import assert from "node:assert/strict";
import test from "node:test";

import { fakeCtx } from "./fakeCtx.ts";
import { withSearch } from "./fakeSearch.ts";
import { searchMessages } from "./search.ts";

const ME = "me@vera.chat";
const MAYA = "maya@vera.chat";
const GROUP = "group:vera.chat:1";
const LEFT = "group:vera.chat:2";
const CHANNEL = "channel:vera.chat:1";
const HIDDEN = "channel:vera.chat:2";
const OTHER_SPACE = "channel:vera.chat:3";

function member(conversationId: string, accountId: string) {
  return {
    accountId,
    conversationId,
    lastReadAt: 0,
    muted: false,
    role: "member",
  };
}

function message(
  messageId: string,
  conversationId: string,
  body: string,
  extra: Record<string, unknown> = {},
) {
  return {
    attachments: [],
    authorId: MAYA,
    authorName: "Maya",
    body,
    conversationId,
    messageId,
    sentAt: Number(messageId.slice(1)),
    ...extra,
  };
}

/**
 * Me in a group, a group I left, and a space whose channels I read (one
 * left out of my inbox), plus a space I'm not in.
 */
function setup({ filled = false } = {}) {
  const fake = fakeCtx({
    conversations: [
      {
        conversationId: GROUP,
        createdBy: MAYA,
        kind: "group",
        name: "Crew",
        updatedAt: 1,
      },
      {
        conversationId: LEFT,
        createdBy: MAYA,
        kind: "group",
        name: "Old",
        updatedAt: 1,
      },
      {
        conversationId: CHANNEL,
        createdBy: MAYA,
        kind: "channel",
        name: "general",
        spaceId: "space:1",
        updatedAt: 1,
      },
      {
        conversationId: HIDDEN,
        createdBy: MAYA,
        kind: "channel",
        name: "random",
        spaceId: "space:1",
        updatedAt: 1,
      },
      {
        conversationId: OTHER_SPACE,
        createdBy: MAYA,
        kind: "channel",
        name: "secret",
        spaceId: "space:2",
        updatedAt: 1,
      },
    ],
    inboxEntries: filled
      ? [
          {
            accountId: ME,
            activityAt: 3,
            conversationId: GROUP,
            section: "chats",
          },
          {
            accountId: ME,
            activityAt: 2,
            conversationId: CHANNEL,
            section: "channels",
            spaceId: "space:1",
          },
          {
            accountId: ME,
            activityAt: 1,
            conversationId: HIDDEN,
            section: "hidden",
            spaceId: "space:1",
          },
        ]
      : [],
    members: [
      member(GROUP, ME),
      member(GROUP, MAYA),
      member(LEFT, MAYA),
      { ...member(HIDDEN, ME), hiddenFromInbox: true },
    ],
    messages: [
      message("m1", GROUP, "Pizza at Luigi's tonight?"),
      message("m2", GROUP, "pizza again"),
      message("m3", LEFT, "Pizza tonight, after you left"),
      message("m4", CHANNEL, "Who brings pizza tonight"),
      message("m5", OTHER_SPACE, "secret pizza tonight"),
      message("m6", GROUP, "", { deletedAt: 6 }),
      message("m7", GROUP, "pizza tonight in the thread", {
        threadId: "m1",
        threadOnly: true,
      }),
      message("m8", HIDDEN, "late pizza tonight"),
    ],
    sequencing: filled ? [{ done: true, key: "inboxFill" }] : [],
    spaceMembers: [
      { accountId: ME, role: "member", spaceId: "space:1" },
      { accountId: MAYA, role: "member", spaceId: "space:2" },
    ],
    spaces: [
      { name: "Bot Lounge", spaceId: "space:1" },
      { name: "Hidden", spaceId: "space:2" },
    ],
  });
  return { ctx: withSearch(fake) };
}

function ids(found: { messages: readonly { messageId: string }[] }) {
  return found.messages.map(({ messageId }) => messageId);
}

void test("finds messages with every word, newest first, only where I read", async () => {
  const { ctx } = setup({ filled: true });
  const found = await searchMessages(ctx, ME, { text: "PIZZA tonig" });
  assert.deepEqual(ids(found), ["m8", "m7", "m4", "m1"]);
  assert.deepEqual(
    found.conversations.map(({ conversationId }) => conversationId).sort(),
    [CHANNEL, GROUP, HIDDEN].sort(),
  );
  const channel = found.conversations.find(
    ({ conversationId }) => conversationId === CHANNEL,
  );
  assert.equal(channel?.spaceName, "Bot Lounge");
});

void test("leaves out groups I left and spaces I'm not in before rows are filled", async () => {
  const { ctx } = setup();
  const found = await searchMessages(ctx, ME, { text: "pizza" });
  assert.ok(!ids(found).includes("m3"));
  assert.ok(!ids(found).includes("m5"));
  assert.ok(ids(found).includes("m4"));
});

void test("searches one conversation, and only one I can read", async () => {
  const { ctx } = setup({ filled: true });
  const found = await searchMessages(ctx, ME, {
    conversationId: GROUP,
    text: "pizza",
  });
  assert.deepEqual(ids(found), ["m7", "m2", "m1"]);
  await assert.rejects(
    searchMessages(ctx, ME, { conversationId: LEFT, text: "pizza" }),
    /CONVERSATION_NOT_FOUND/,
  );
});

void test("finds nothing for text without words", async () => {
  const { ctx } = setup({ filled: true });
  const found = await searchMessages(ctx, ME, { text: " ?! " });
  assert.deepEqual(found, { conversations: [], messages: [] });
});
