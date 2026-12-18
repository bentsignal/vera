import assert from "node:assert/strict";
import { test } from "node:test";

import type { Block } from "./contract.ts";
import { emojiPieces, withEmojiAsOne, withoutEmoji } from "./emoji-spans.ts";
import { isJumbo } from "./jumbo.ts";
import { spansOf } from "./map-blocks.ts";

const SHIPIT = {
  id: "me@vera.chat/123e4567-e89b-42d3-a456-426614174000",
  name: "shipit",
  url: "https://cdn.example.com/shipit.png",
};

void test("a custom emoji's :name: becomes its image, other names stay text", () => {
  assert.deepEqual(emojiPieces("go :shipit: now :nope:", [SHIPIT]), [
    { text: "go " },
    { imageUrl: SHIPIT.url, text: ":shipit:" },
    { text: " now :nope:" },
  ]);
  assert.deepEqual(emojiPieces(":shipit:", [SHIPIT]), [
    { imageUrl: SHIPIT.url, text: ":shipit:" },
  ]);
  assert.deepEqual(emojiPieces("plain", undefined), [{ text: "plain" }]);
});

void test("spans keep links and mentions around custom emoji", () => {
  assert.deepEqual(
    spansOf(":shipit: see https://vera.chat", undefined, [SHIPIT]),
    [
      { imageUrl: SHIPIT.url, text: ":shipit:" },
      { text: " see " },
      { style: "link", text: "https://vera.chat", url: "https://vera.chat" },
    ],
  );
});

void test("custom emoji count as emoji for drawing a message large", () => {
  assert.equal(isJumbo(withEmojiAsOne(":shipit: 🔥", [SHIPIT])), true);
  assert.equal(isJumbo(withEmojiAsOne(":shipit:", undefined)), false);
  assert.equal(isJumbo(withEmojiAsOne("ok :shipit:", [SHIPIT])), false);
});

void test("a binary that can't draw custom emoji doesn't draw them large", () => {
  const block = {
    jumbo: true,
    part: "message",
    spans: [{ imageUrl: SHIPIT.url, text: ":shipit:" }],
    type: "text",
  } satisfies Block;
  assert.equal(withoutEmoji(block).jumbo, undefined);
  assert.equal(withoutEmoji({ ...block, spans: [{ text: "🔥" }] }).jumbo, true);
});

void test("a custom emoji that isn't well formed stays its :name:", () => {
  for (const bad of [
    { ...SHIPIT, url: "http://cdn.example.com/shipit.png" },
    { ...SHIPIT, url: "javascript:alert(1)" },
    { ...SHIPIT, id: "not-an-id" },
    { ...SHIPIT, id: `me\t@vera.chat/${SHIPIT.id.split("/")[1] ?? ""}` },
  ]) {
    assert.deepEqual(emojiPieces("go :shipit:", [bad]), [
      { text: "go :shipit:" },
    ]);
  }
});
