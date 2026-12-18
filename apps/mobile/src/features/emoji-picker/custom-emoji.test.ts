import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addsToSpaceEmoji,
  customSection,
  emojiLabel,
  emojiToken,
  nameProblem,
  offeredIn,
  pickedOf,
  searchCustom,
  shownToken,
  typedName,
} from "./custom-emoji.ts";
import { storedRecent, withRecent } from "./recent-emoji.ts";

const ME = "me@vera.chat";
const SPACE = "space:vera.chat:0b6c3f52-55a8-4f0e-9a8c-0d8e2c1a7f10";
const UUID = "00000000-0000-4000-8000-000000000001";
const URL = "https://media.vera.chat/prod/party.png";

const mine = {
  custom: { id: `${ME}/${UUID}`, url: URL },
  emoji: ":party:",
};
const spaces = {
  custom: { id: `${SPACE}/${UUID}`, url: URL },
  emoji: ":party:",
};

void test("an emoji's token reads back as the emoji", () => {
  assert.equal(emojiToken({ emoji: "👍🏽" }), "👍🏽");
  assert.deepEqual(pickedOf("👍🏽"), { emoji: "👍🏽" });
  assert.deepEqual(pickedOf(emojiToken(mine)), mine);
  assert.equal(emojiLabel(emojiToken(mine)), ":party:");
  // Two sets' emoji of one name are different reactions.
  assert.notEqual(emojiToken(mine), emojiToken(spaces));
  // Reaction keys split on a space (reaction-toggles.ts).
  assert.equal(emojiToken(mine).includes(" "), false);
});

void test("custom emoji are offered to their owner and the space's members", () => {
  const none = new Set<string>();
  const known = new Set([mine.custom.id, spaces.custom.id]);
  const here = { known, self: ME, spaces: new Set([SPACE]) };
  assert.equal(offeredIn({ emoji: "🔥" }, { self: ME, spaces: none }), true);
  assert.equal(offeredIn(mine, { known, self: ME, spaces: none }), true);
  assert.equal(
    offeredIn(mine, { known, self: "other@vera.chat", spaces: none }),
    false,
  );
  assert.equal(offeredIn(spaces, { known, self: ME, spaces: none }), false);
  assert.equal(offeredIn(spaces, here), true);
  // Removed from its set.
  assert.equal(offeredIn(mine, { ...here, known: new Set() }), false);
  // Not until the sets have loaded.
  assert.equal(offeredIn(mine, { self: ME, spaces: none }), false);
  assert.equal(offeredIn({ emoji: "🔥" }, { self: ME, spaces: none }), true);
});

void test("a set is a picker section, and its emoji are found by name", () => {
  const set = [
    { addedAt: 1, addedBy: ME, id: mine.custom.id, name: "party", url: URL },
    {
      addedAt: 2,
      addedBy: ME,
      id: `${ME}/00000000-0000-4000-8000-000000000002`,
      name: "party_parrot",
      url: URL,
    },
  ];
  assert.deepEqual(customSection("mine", "Your Emojis", []), []);
  assert.equal(
    customSection("mine", "Your Emojis", [], true)[0]?.addable,
    true,
  );
  const [section] = customSection("mine", "Your Emojis", set);
  assert.deepEqual(
    section?.items.map((item) => [item.kind, item.label]),
    [
      ["custom", ":party:"],
      ["custom", ":party_parrot:"],
    ],
  );
  assert.deepEqual(
    searchCustom([set], "parrot").map((item) => item.label),
    [":party_parrot:"],
  );
  assert.deepEqual(searchCustom([set], ":party").length, 2);
  assert.deepEqual(searchCustom([set], " "), []);
});

void test("names are kept as typed, in lowercase with _ for spaces", () => {
  assert.equal(typedName("Party Parrot"), "party_parrot");
});

void test("recently used keeps custom emoji, once each", () => {
  const recent = withRecent(withRecent([mine], spaces), mine);
  assert.deepEqual(recent, [mine, spaces]);
  assert.deepEqual(storedRecent(JSON.parse(JSON.stringify(recent))), recent);
  assert.deepEqual(storedRecent([{ custom: { id: 1 }, emoji: ":x:" }]), [
    { emoji: ":x:" },
  ]);
});

void test("a reaction from another PDS shows by name unless its custom emoji is well formed", () => {
  assert.equal(shownToken(mine), emojiToken(mine));
  assert.equal(shownToken({ emoji: "👍" }), "👍");
  for (const custom of [
    { id: mine.custom.id, url: "http://media.vera.chat/party.png" },
    { id: mine.custom.id, url: "https://media.vera.chat/a\tb.png" },
    { id: `me\t@vera.chat/${UUID}`, url: URL },
    { id: "not-an-id", url: URL },
  ]) {
    assert.equal(shownToken({ custom, emoji: ":party:" }), ":party:");
  }
  assert.equal(shownToken({ emoji: "a\tb" }), null);
  assert.equal(shownToken({ emoji: "" }), null);
});

void test("only accounts of a space's host add to its emoji", () => {
  assert.equal(addsToSpaceEmoji(ME, SPACE), true);
  assert.equal(addsToSpaceEmoji("maya@other.example", SPACE), false);
  assert.equal(addsToSpaceEmoji("maya@chat.vera.chat", SPACE), false);
});

void test("a typed name's problem says what to fix", () => {
  assert.equal(nameProblem(""), undefined);
  assert.equal(nameProblem("party_parrot2"), undefined);
  assert.equal(
    nameProblem(typedName("party-parrot!")),
    "Names can't have “-” or “!”. Use letters, numbers, and _.",
  );
  assert.equal(
    nameProblem(typedName("a-b-c")),
    "Names can't have “-”. Use letters, numbers, and _.",
  );
  assert.equal(
    nameProblem("a.b!c-d."),
    "Names can't have “.”, “!” or “-”. Use letters, numbers, and _.",
  );
  assert.equal(nameProblem("a"), "Names need at least 2 characters.");
  assert.equal(
    nameProblem("a".repeat(33)),
    "Names can be at most 32 characters.",
  );
});

void test("while typing, only characters that aren't allowed count", () => {
  assert.equal(nameProblem("a", { length: false }), undefined);
  assert.equal(
    nameProblem("a!", { length: false }),
    "Names can't have “!”. Use letters, numbers, and _.",
  );
});
