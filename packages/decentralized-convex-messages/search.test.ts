import assert from "node:assert/strict";
import test from "node:test";

import type { Doc } from "./_generated/dataModel.js";
import {
  CHANNEL,
  fixture,
  GROUP,
  HIDDEN,
  ids,
  indexed,
  LEFT,
  MAYA,
  ME,
  message,
  OTHER_SPACE,
  setup,
} from "./search.testing.ts";
import { searchMessages } from "./search.ts";
import { reindexText } from "./searchIndex.ts";

void test("finds messages with every word, newest first, only where I read", async () => {
  const { ctx } = await setup({ filled: true });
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

void test("ignores stale inbox entries after leaving a group or space", async () => {
  const { ctx } = await setup({ filled: true });
  for (const conversationId of [LEFT, OTHER_SPACE]) {
    await ctx.db.insert("inboxEntries", {
      accountId: ME,
      conversationId,
      section: "chats",
      activityAt: 2,
    });
  }
  assert.deepEqual(ids(await searchMessages(ctx, ME, { text: "pizza" })), [
    "m8",
    "m7",
    "m4",
    "m2",
    "m1",
  ]);
});

void test("searches one conversation, and only one I can read", async () => {
  const { ctx } = await setup({ filled: true });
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
  const { ctx } = await setup({ filled: true });
  const found = await searchMessages(ctx, ME, { text: " ?! " });
  assert.deepEqual(found, { conversations: [], messages: [], next: null });
});

void test("matches the start of words, and a lone letter as a word", async () => {
  const fake = fixture({ filled: true });
  await fake.ctx.db.insert(
    "messages",
    message("m20", GROUP, "Brunch by the LAKE, a plan"),
  );
  const { ctx } = await indexed(fake);
  assert.deepEqual(ids(await searchMessages(ctx, ME, { text: "lak" })), [
    "m20",
  ]);
  assert.deepEqual(ids(await searchMessages(ctx, ME, { text: "ake" })), []);
  assert.deepEqual(ids(await searchMessages(ctx, ME, { text: "a" })), ["m20"]);
  assert.deepEqual(ids(await searchMessages(ctx, ME, { text: "lake p" })), [
    "m20",
  ]);
});

void test("finds an edited message by its new words, and a deleted one not at all", async () => {
  const fake = await setup({ filled: true });
  const [first] = fake
    .rows("messages")
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- The fake's rows are untyped.
    .map((row) => row as unknown as Doc<"messages">)
    .filter(({ messageId }) => messageId === "m1");
  assert.ok(first !== undefined);
  const edited = { ...first, body: "Tacos at Luigi's tonight?" };
  await fake.patchRow(first._id, { body: edited.body });
  await reindexText(fake.ctx, first, edited);
  assert.deepEqual(ids(await searchMessages(fake.ctx, ME, { text: "tacos" })), [
    "m1",
  ]);
  assert.ok(
    !ids(await searchMessages(fake.ctx, ME, { text: "pizza" })).includes("m1"),
  );
  await reindexText(fake.ctx, edited, null);
  await fake.deleteRow(first._id);
  assert.deepEqual(
    ids(await searchMessages(fake.ctx, ME, { text: "tacos" })),
    [],
  );
  assert.ok(
    fake.rows("searchText").every(({ message }) => message !== first._id),
  );
});

void test("a specific keyword in a chat excludes unrelated short replies", async () => {
  const fake = fixture({ filled: true });
  for (const [index, body] of [
    "Pick up some kibble for the dog",
    "lol (#308)",
    "haha yes (#440)",
    "👀 (#274)",
  ].entries()) {
    await fake.ctx.db.insert(
      "messages",
      message(`m${20 + index}`, GROUP, body),
    );
  }
  const { ctx } = await indexed(fake);
  const result = await searchMessages(ctx, ME, {
    conversationId: GROUP,
    text: "Kibble",
  });
  assert.deepEqual(ids(result), ["m20"]);
});

void test("combines author, explicit mentions, links, kind and a half-open time range", async () => {
  const fake = fixture({ filled: true });
  const mentions = [{ accountId: ME, name: "Me" }];
  for (const row of [
    message("m11", GROUP, "@Me driving vera.chat", { mentions }),
    message("m12", GROUP, "@Me driving vera.chat", { mentions, authorId: ME }),
    message("m13", GROUP, "@Me driving vera.chat"),
    message("m14", GROUP, "@Me driving", { mentions }),
    message("m15", CHANNEL, "@Me driving vera.chat", { mentions }),
    message("m16", GROUP, "@Me driving vera.chat", { mentions }),
    message("m17", LEFT, "@Me driving vera.chat", { mentions }),
  ])
    await fake.ctx.db.insert("messages", row);
  const { ctx } = await indexed(fake);
  const found = await searchMessages(ctx, ME, {
    text: "driv",
    filters: {
      kind: "group",
      authorId: MAYA,
      mentionId: ME,
      has: ["link"],
      since: 11,
      until: 16,
    },
  });
  assert.deepEqual(ids(found), ["m11"]);
  assert.deepEqual(
    ids(
      await searchMessages(ctx, ME, {
        text: "",
        filters: { kind: "channel", since: 8, until: 15 },
      }),
    ),
    ["m8"],
  );
  assert.deepEqual(
    ids(
      await searchMessages(ctx, ME, {
        text: "",
        filters: { since: 12, until: 12 },
      }),
    ),
    [],
  );
});

void test("filter-only searches include captionless media and require each content type", async () => {
  const fake = fixture({ filled: true });
  for (const [id, kinds] of [
    ["m20", ["image", "file"]],
    ["m21", ["image"]],
    ["m22", ["video"]],
  ] as const) {
    await fake.ctx.db.insert(
      "messages",
      message(id, GROUP, "", {
        attachments: kinds.map((kind) => ({
          kind,
          name: "pic",
          size: 10,
          mimeType: "test",
          url: "https://vera.chat/file",
        })),
      }),
    );
  }
  const { ctx } = await indexed(fake);
  assert.deepEqual(
    ids(
      await searchMessages(ctx, ME, {
        text: "",
        filters: { has: ["image", "file"] },
      }),
    ),
    ["m20"],
  );
  assert.deepEqual(
    ids(
      await searchMessages(ctx, ME, { text: "", filters: { has: ["image"] } }),
    ),
    ["m21", "m20"],
  );
  assert.deepEqual(
    ids(
      await searchMessages(ctx, ME, { text: "", filters: { has: ["video"] } }),
    ),
    ["m22"],
  );
  assert.deepEqual(
    ids(
      await searchMessages(ctx, ME, { text: "", filters: { has: ["link"] } }),
    ),
    [],
  );
  assert.deepEqual(
    ids(await searchMessages(ctx, ME, { text: "", filters: {} })),
    [],
  );
});
