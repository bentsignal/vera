import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  emojiDataFrom,
  emojiVersionFor,
  searchEmoji,
  unicodeSections,
} from "./emoji-catalog.ts";
import {
  MAX_RECENT,
  recentSection,
  storedRecent,
  withRecent,
} from "./recent-emoji.ts";

const DATA = emojiDataFrom(
  JSON.parse(readFileSync(new URL("emoji-data.json", import.meta.url), "utf8")),
);

const NEWEST = { maxVersion: 99, tone: 0 } as const;

/**
 * Every server since reactions began takes a reaction of at most 16
 * UTF-16 units with no whitespace (`validEmoji` in
 * @decentralized-convex/messages), so any emoji picked reaches older
 * servers in a federated conversation too.
 */
void test("emoji-data.json reads back whole", () => {
  const rows = DATA.flatMap(({ emoji }) => emoji);
  assert.equal(DATA.length, 9);
  assert.ok(rows.length > 1900);
  assert.ok(rows.some((row) => row.length === 6));
});

void test("every emoji, in every skin tone, fits the oldest server's rule", () => {
  for (const { emoji } of DATA) {
    for (const [base, , , , skins] of emoji) {
      for (const each of [base, ...(skins ?? [])]) {
        assert.ok(each.length > 0 && each.length <= 16, each);
        assert.ok(!/\s/u.test(each), each);
      }
    }
  }
});

void test("it offers skin tones, flags, and ZWJ sequences", () => {
  const all = unicodeSections(DATA, NEWEST).flatMap(({ items }) =>
    items.map((item) => item.picked.emoji),
  );
  for (const emoji of ["👍", "❤️", "🇯🇵", "🏴‍☠️", "👨‍👩‍👧‍👦", "❗"]) {
    assert.ok(all.includes(emoji), emoji);
  }
  const toned = unicodeSections(DATA, { maxVersion: 99, tone: 3 }).flatMap(
    ({ items }) => items.map((item) => item.picked.emoji),
  );
  assert.ok(toned.includes("👍🏽"));
  assert.ok(toned.includes("🧑🏽‍🤝‍🧑🏽"));
});

void test("sections follow Unicode's groups, without skin tone swatches", () => {
  const sections = unicodeSections(DATA, NEWEST);
  assert.deepEqual(
    sections.map((section) => section.key),
    [
      "smileys",
      "people",
      "nature",
      "food",
      "travel",
      "activities",
      "objects",
      "symbols",
      "flags",
    ],
  );
  assert.equal(sections[0]?.items[0]?.picked.emoji, "😀");
  const all = sections.flatMap(({ items }) => items.map((item) => item.key));
  assert.ok(!all.includes("🏽"));
  assert.equal(new Set(all).size, all.length);
});

void test("emoji newer than the device draws are left out", () => {
  const ios17 = emojiVersionFor("ios", "17.5");
  assert.equal(ios17, 15.1);
  const emoji = unicodeSections(DATA, { maxVersion: ios17, tone: 0 }).flatMap(
    ({ items }) => items.map((item) => item.picked.emoji),
  );
  // 🫩 (face with bags under eyes) came in Emoji 16.
  assert.ok(!emoji.includes("🫩"));
  assert.ok(emoji.includes("🙂‍↕️"));
  assert.ok(
    unicodeSections(DATA, NEWEST)
      .flatMap(({ items }) => items.map((item) => item.picked.emoji))
      .includes("🫩"),
  );
});

void test("OS releases map to the emoji they draw", () => {
  assert.equal(emojiVersionFor("ios", "26.4"), 17);
  assert.equal(emojiVersionFor("ios", "18.3"), 15.1);
  assert.equal(emojiVersionFor("ios", "15.0"), 12.1);
  assert.equal(emojiVersionFor("android", 37), 17);
  assert.equal(emojiVersionFor("android", 34), 15);
  assert.equal(emojiVersionFor("android", 29), 12.1);
});

void test("a skin tone newer than the device draws keeps the default", () => {
  // 🤝 is old, but its skin tones came in Emoji 14.
  const items = unicodeSections(DATA, { maxVersion: 13.1, tone: 2 }).flatMap(
    ({ items: each }) => each,
  );
  assert.ok(items.some((item) => item.picked.emoji === "🤝"));
  assert.ok(items.some((item) => item.picked.emoji === "👍🏼"));
});

void test("search matches names first, then keywords", () => {
  const found = searchEmoji(DATA, "thumbs", NEWEST).map(
    (item) => item.picked.emoji,
  );
  assert.deepEqual(found.slice(0, 2), ["👍", "👎"]);
  const exclamation = searchEmoji(DATA, "exclamation", NEWEST).map(
    (item) => item.picked.emoji,
  );
  assert.ok(exclamation.includes("❗"));
  const laugh = searchEmoji(DATA, "lol", NEWEST).map(
    (item) => item.picked.emoji,
  );
  assert.ok(laugh.includes("😂"));
  const red = searchEmoji(DATA, "red heart", NEWEST).map(
    (item) => item.picked.emoji,
  );
  assert.equal(red[0], "❤️");
  assert.deepEqual(searchEmoji(DATA, "   ", NEWEST), []);
  assert.deepEqual(searchEmoji(DATA, "zzzzqq", NEWEST), []);
});

void test("search shows the chosen skin tone", () => {
  const found = searchEmoji(DATA, "thumbs up", { maxVersion: 99, tone: 5 });
  assert.equal(found[0]?.picked.emoji, "👍🏿");
});

void test("an emoji typed into search finds itself", () => {
  assert.deepEqual(
    searchEmoji(DATA, "🔥", NEWEST).map((item) => item.picked.emoji),
    ["🔥"],
  );
});

void test("recently used puts the newest first, once, and keeps a few", () => {
  let recent = withRecent([], { emoji: "🔥" });
  recent = withRecent(recent, { emoji: "🎉" });
  recent = withRecent(recent, { emoji: "🔥" });
  assert.deepEqual(recent, [{ emoji: "🔥" }, { emoji: "🎉" }]);
  for (let index = 0; index < 40; index += 1) {
    recent = withRecent(recent, { emoji: String(index) });
  }
  assert.equal(recent.length, MAX_RECENT);
});

void test("recently used reads back only what it stored", () => {
  assert.deepEqual(storedRecent(undefined), []);
  assert.deepEqual(storedRecent([{ emoji: "🔥" }, { emoji: 3 }, "x", null]), [
    { emoji: "🔥" },
  ]);
});

void test("the recently used section names each emoji, and shows only once used", () => {
  assert.deepEqual(recentSection(DATA, []), []);
  const [section] = recentSection(DATA, [{ emoji: "👍🏽" }, { emoji: "🔥" }]);
  assert.deepEqual(
    section?.items.map((item) => item.label),
    ["thumbs up", "fire"],
  );
});
