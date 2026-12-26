import assert from "node:assert/strict";
import test from "node:test";

import {
  addCustomEmoji,
  customEmoji,
  removeCustomEmoji,
} from "./customEmoji.ts";
import {
  customEmojiId,
  customEmojiName,
  customEmojiOwner,
  emojiImageUnder,
  MAX_ACCOUNT_EMOJI,
} from "./customEmojiNames.ts";
import { fakeCtx } from "./fakeCtx.ts";
import { quickReactions, setQuickReactions } from "./quickReactions.ts";
import { react, reactions } from "./reactions.ts";

const ME = "me@vera.chat";
const MAYA = "maya@vera.chat";
const LEO = "leo@vera.chat";
const SPACE = "space:vera.chat:0b6c3f52-55a8-4f0e-9a8c-0d8e2c1a7f10";
const GROUP = "group:vera.chat:1";
const URL = "https://media.vera.chat/prod/party.png";

function uuid(n: number) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function setup() {
  return fakeCtx({
    conversations: [
      { conversationId: GROUP, createdBy: ME, kind: "group", updatedAt: 0 },
    ],
    members: [ME, MAYA].map((accountId) => ({
      accountId,
      conversationId: GROUP,
      lastReadAt: 0,
      muted: false,
      role: "member",
    })),
    messages: [
      {
        attachments: [],
        authorId: MAYA,
        authorName: "Maya",
        body: "hi",
        conversationId: GROUP,
        messageId: "m1",
        sentAt: 1,
      },
    ],
    spaces: [{ createdBy: ME, name: "Book club", spaceId: SPACE }],
    spaceMembers: [ME, MAYA].map((accountId) => ({
      accountId,
      role: accountId === ME ? "owner" : "member",
      spaceId: SPACE,
    })),
  });
}

void test("an ID names whose set an emoji is from", () => {
  assert.equal(customEmojiOwner(customEmojiId(ME, uuid(1))), ME);
  assert.equal(customEmojiOwner(customEmojiId(SPACE, uuid(1))), SPACE);
  assert.equal(customEmojiOwner(`${ME}/not-a-uuid`), null);
  assert.equal(customEmojiOwner(uuid(1)), null);
  assert.equal(customEmojiName(":party_parrot:"), "party_parrot");
  assert.equal(customEmojiName(":Party:"), null);
  assert.equal(customEmojiName("party"), null);
});

void test("an account keeps its own emoji, by name", async () => {
  const { ctx } = setup();
  const party = customEmojiId(ME, uuid(1));
  await addCustomEmoji(ctx, ME, { id: party, name: "party", url: URL });
  await addCustomEmoji(ctx, ME, {
    id: customEmojiId(ME, uuid(2)),
    name: "cool",
    url: URL,
  });
  // A retry is fine.
  await addCustomEmoji(ctx, ME, { id: party, name: "party", url: URL });
  const mine = await customEmoji(ctx, ME, {});
  assert.deepEqual(
    mine.emoji.map(({ addedBy, id, name }) => ({ addedBy, id, name })),
    [
      { addedBy: ME, id: customEmojiId(ME, uuid(2)), name: "cool" },
      { addedBy: ME, id: party, name: "party" },
    ],
  );
  assert.deepEqual(await customEmoji(ctx, MAYA, {}), { emoji: [] });
  await removeCustomEmoji(ctx, ME, { id: party });
  assert.deepEqual(
    (await customEmoji(ctx, ME, {})).emoji.map(({ name }) => name),
    ["cool"],
  );
});

void test("adding checks the name, image, ID, and limit", async () => {
  const { ctx } = setup();
  function add(name: string, id = customEmojiId(ME, uuid(1)), url = URL) {
    return addCustomEmoji(ctx, ME, { id, name, url });
  }
  await assert.rejects(add("a"), /INVALID_CUSTOM_EMOJI/);
  await assert.rejects(add("Party"), /INVALID_CUSTOM_EMOJI/);
  await assert.rejects(add("party", undefined, "http://x.example/a.png"));
  await assert.rejects(add("party", customEmojiId(MAYA, uuid(1))));
  await add("party");
  await assert.rejects(add("party", customEmojiId(ME, uuid(2))), /NAME_TAKEN/);
  await assert.rejects(add("other", customEmojiId(ME, uuid(1))), /ID_TAKEN/);
  for (let n = 2; n <= MAX_ACCOUNT_EMOJI; n++) {
    await add(`e${String(n)}`, customEmojiId(ME, uuid(n)));
  }
  await assert.rejects(
    add("one_more", customEmojiId(ME, uuid(999))),
    /TOO_MANY_EMOJI/,
  );
});

void test("any member adds to a space's emoji; only its owner removes them by default", async () => {
  const { ctx } = setup();
  const books = customEmojiId(SPACE, uuid(1));
  const shelf = customEmojiId(SPACE, uuid(2));
  // A member adds one, and who added it is kept.
  await addCustomEmoji(ctx, MAYA, {
    id: books,
    name: "books",
    spaceId: SPACE,
    url: URL,
  });
  await addCustomEmoji(ctx, ME, {
    id: shelf,
    name: "shelf",
    spaceId: SPACE,
    url: URL,
  });
  // Names stay unique within the set, whoever adds.
  await assert.rejects(
    addCustomEmoji(ctx, ME, {
      id: customEmojiId(SPACE, uuid(3)),
      name: "books",
      spaceId: SPACE,
      url: URL,
    }),
    /EMOJI_NAME_TAKEN/,
  );
  const read = await customEmoji(ctx, MAYA, { spaceId: SPACE });
  assert.deepEqual(
    read.emoji.map(({ addedBy, name }) => ({ addedBy, name })),
    [
      { addedBy: MAYA, name: "books" },
      { addedBy: ME, name: "shelf" },
    ],
  );
  // Someone outside the space neither adds nor reads.
  await assert.rejects(
    addCustomEmoji(ctx, LEO, {
      id: customEmojiId(SPACE, uuid(4)),
      name: "outside",
      spaceId: SPACE,
      url: URL,
    }),
    /SPACE_NOT_FOUND/,
  );
  await assert.rejects(
    customEmoji(ctx, LEO, { spaceId: SPACE }),
    /SPACE_NOT_FOUND/,
  );
  // A member can't remove one, even one they added.
  await assert.rejects(
    removeCustomEmoji(ctx, MAYA, { id: books }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await assert.rejects(
    removeCustomEmoji(ctx, MAYA, { id: shelf }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await assert.rejects(
    removeCustomEmoji(ctx, LEO, { id: shelf }),
    /SPACE_NOT_FOUND/,
  );
  // A space's emoji isn't anyone's own.
  assert.deepEqual(await customEmoji(ctx, ME, {}), { emoji: [] });
  assert.deepEqual(await customEmoji(ctx, MAYA, {}), { emoji: [] });
  // The owner removes any of them, whoever added it.
  await removeCustomEmoji(ctx, ME, { id: books });
  await removeCustomEmoji(ctx, ME, { id: shelf });
  assert.deepEqual(await customEmoji(ctx, MAYA, { spaceId: SPACE }), {
    emoji: [],
  });
});

void test("a reaction can be a custom emoji, kept apart from one of the same name", async () => {
  const { ctx } = setup();
  const custom = { id: customEmojiId(ME, uuid(1)), url: URL };
  const base = { conversationId: GROUP, messageId: "m1", on: true };
  await react(ctx, ME, "Me", { ...base, custom, emoji: ":party:" });
  await react(ctx, ME, "Me", { ...base, emoji: ":party:" });
  await react(ctx, ME, "Me", { ...base, custom, emoji: ":party:" });
  const found = await reactions(ctx, ME, {
    conversationId: GROUP,
    messageIds: ["m1"],
  });
  assert.deepEqual(
    found.reactions.map((each) => each.custom),
    [custom, undefined],
  );
  // An app that doesn't know custom emoji takes it back by its name.
  await react(ctx, ME, "Me", { ...base, emoji: ":party:", on: false });
  await react(ctx, ME, "Me", { ...base, emoji: ":party:", on: false });
  const left = await reactions(ctx, ME, {
    conversationId: GROUP,
    messageIds: ["m1"],
  });
  assert.equal(left.reactions.length, 0);
});

void test("a custom reaction's name and image must be well formed", async () => {
  const { ctx } = setup();
  const base = { conversationId: GROUP, messageId: "m1", on: true };
  const id = customEmojiId(ME, uuid(1));
  const bad = [
    { custom: { id, url: URL }, emoji: "party" },
    { custom: { id, url: URL }, emoji: "👍" },
    { custom: { id: "x", url: URL }, emoji: ":party:" },
    { custom: { id, url: "javascript:alert(1)" }, emoji: ":party:" },
    { custom: { id, url: "https://a.example/a b.png" }, emoji: ":party:" },
  ];
  for (const each of bad) {
    await assert.rejects(react(ctx, ME, "Me", { ...base, ...each }));
  }
});

void test("quick reactions take custom emoji, distinct by ID", async () => {
  const { ctx } = setup();
  const mine = { id: customEmojiId(ME, uuid(1)), url: URL };
  const space = { id: customEmojiId(SPACE, uuid(1)), url: URL };
  const reactions = [
    { emoji: "👍" },
    { custom: mine, emoji: ":party:" },
    { custom: space, emoji: ":party:" },
  ];
  await setQuickReactions(ctx, ME, { reactions });
  assert.deepEqual(await quickReactions(ctx, ME), { reactions });
  await assert.rejects(
    setQuickReactions(ctx, ME, {
      reactions: [
        { custom: mine, emoji: ":party:" },
        { custom: mine, emoji: ":party:" },
      ],
    }),
  );
});

void test("an account of another PDS adds only to a space's set here", async () => {
  const { ctx } = setup();
  const visitor = { visitor: true };
  await assert.rejects(
    addCustomEmoji(
      ctx,
      ME,
      { id: customEmojiId(ME, uuid(1)), name: "party", url: URL },
      visitor,
    ),
    /HOME_ACCOUNT_REQUIRED/,
  );
  await addCustomEmoji(
    ctx,
    ME,
    {
      id: customEmojiId(SPACE, uuid(1)),
      name: "books",
      spaceId: SPACE,
      url: URL,
    },
    visitor,
  );
  assert.deepEqual(
    (await customEmoji(ctx, ME, { spaceId: SPACE })).emoji.map(
      ({ name }) => name,
    ),
    ["books"],
  );
});

void test("an image is checked against where a PDS keeps its uploads", () => {
  const bases = [
    "https://media.vera.chat/prod/",
    "https://deployment.convex.cloud/api/storage/",
  ];
  for (const url of [
    URL,
    "https://deployment.convex.cloud/api/storage/0b6c3f52-55a8-4f0e-9a8c-0d8e2c1a7f10",
  ]) {
    assert.equal(emojiImageUnder(url, bases), true, url);
  }
  for (const url of [
    "https://media.vera.chat/dev/party.png",
    "https://media.vera.chat/prod",
    "https://media.vera.chat/prod/../dev/party.png",
    "https://media.vera.chat.example/prod/party.png",
    "https://someone@media.vera.chat/prod/party.png",
    "http://media.vera.chat/prod/party.png",
    "https://elsewhere.example/prod/party.png",
    "https://deployment.convex.cloud/api/other/1",
  ]) {
    assert.equal(emojiImageUnder(url, bases), false, url);
  }
  assert.equal(emojiImageUnder(URL, []), false);
});
