import assert from "node:assert/strict";
import { test } from "node:test";

import { emojiQuery, insertEmoji, usedEmoji } from "./emoji-text.ts";

const URL_BASE = "https://cdn.example.com/emoji";
const UUID = "123e4567-e89b-42d3-a456-426614174000";
const SHIPIT = {
  addedAt: 0,
  addedBy: "me@vera.chat",
  id: `me@vera.chat/${UUID}`,
  name: "shipit",
  url: `${URL_BASE}/shipit.png`,
};
const SPACE_SHIPIT = {
  ...SHIPIT,
  id: `space:vera.chat:x/${UUID}`,
  url: `${URL_BASE}/other.png`,
};

void test("finds the :name being typed at the cursor", () => {
  assert.deepEqual(emojiQuery("ship it :sh", 11), { query: "sh", start: 8 });
  assert.deepEqual(emojiQuery(":party", 6), { query: "party", start: 0 });
  assert.deepEqual(emojiQuery(":Fire", 5), { query: "fire", start: 0 });
});

void test("suggests nothing for one letter, a time, or a finished name", () => {
  assert.equal(emojiQuery("hi :s", 5), null);
  assert.equal(emojiQuery("at 10:30", 8), null);
  assert.equal(emojiQuery("note:xy", 7), null);
  assert.equal(emojiQuery(":shipit: ", 9), null);
  assert.equal(emojiQuery("hi :sh there", 12), null);
});

void test("puts an emoji in place of the typed name, with a space", () => {
  assert.deepEqual(insertEmoji("go :sh", 3, 6, ":shipit:"), {
    cursor: 12,
    text: "go :shipit: ",
  });
  assert.deepEqual(insertEmoji("go :sh now", 3, 6, "🔥"), {
    cursor: 6,
    text: "go 🔥 now",
  });
  assert.deepEqual(insertEmoji("", 0, 0, ":shipit:"), {
    cursor: 9,
    text: ":shipit: ",
  });
});

void test("names the custom emoji a message writes, once, the first offered", () => {
  assert.deepEqual(
    usedEmoji(":shipit: and :shipit: and :nope:", [SHIPIT, SPACE_SHIPIT]),
    [{ id: SHIPIT.id, name: "shipit", url: SHIPIT.url }],
  );
  assert.equal(usedEmoji("no emoji here", [SHIPIT]), undefined);
  assert.equal(usedEmoji("shipit without colons", [SHIPIT]), undefined);
});
