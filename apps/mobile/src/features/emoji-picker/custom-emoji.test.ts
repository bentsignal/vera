import assert from "node:assert/strict";
import { test } from "node:test";

import {
  customSection,
  emojiLabel,
  emojiToken,
  offeredIn,
  pickedOf,
  searchCustom,
  suggestedName,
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

void test("custom emoji are offered where they belong", () => {
  const here = { self: ME, spaceId: SPACE };
  assert.equal(offeredIn({ emoji: "🔥" }, { self: ME }), true);
  assert.equal(offeredIn(mine, { self: ME }), true);
  assert.equal(offeredIn(mine, { self: "other@vera.chat" }), false);
  assert.equal(offeredIn(spaces, { self: ME }), false);
  assert.equal(offeredIn(spaces, here), true);
  // Removed from its set.
  assert.equal(offeredIn(mine, { ...here, known: new Set() }), false);
  assert.equal(
    offeredIn(mine, { ...here, known: new Set([mine.custom.id]) }),
    true,
  );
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

void test("names come from a file name or what's typed", () => {
  assert.equal(suggestedName("Party Parrot.gif"), "party_parrot");
  assert.equal(suggestedName("IMG_0042.HEIC"), "img_0042");
  assert.equal(suggestedName("😀.png"), "");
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
