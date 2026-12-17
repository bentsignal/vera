import assert from "node:assert/strict";
import { test } from "node:test";

import {
  cursorAfter,
  fieldCharacter,
  fieldEmoji,
  intoField,
  outOfField,
} from "./field-emoji-text.ts";

const UUID = "123e4567-e89b-42d3-a456-426614174000";
function emoji(name: string, owner = "me@vera.chat") {
  return {
    addedAt: 0,
    addedBy: owner,
    id: `${owner}/${UUID}-${name}`,
    name,
    url: `https://cdn.example.com/${name}.png`,
  };
}
const SHIPIT = emoji("shipit");
const LGTM = emoji("lgtm");
const SPACE_SHIPIT = emoji("shipit", "space:vera.chat:x");

void test("each custom emoji is one character in the field, the same each time", () => {
  const shipit = fieldCharacter(SHIPIT);
  assert.equal(shipit.length, 1);
  assert.equal(fieldCharacter(SHIPIT), shipit);
  assert.notEqual(fieldCharacter(LGTM), shipit);
  assert.notEqual(fieldCharacter(SPACE_SHIPIT), shipit);
});

void test("names come into the field as characters, and leave as names", () => {
  const offered = [SHIPIT, LGTM, SPACE_SHIPIT];
  const field = intoField("ship it :shipit::lgtm: :nope: 10:30", offered);
  assert.equal(
    field,
    `ship it ${fieldCharacter(SHIPIT)}${fieldCharacter(LGTM)} :nope: 10:30`,
  );
  assert.equal(outOfField(field), "ship it :shipit::lgtm: :nope: 10:30");
});

void test("text without offered emoji comes in as it is", () => {
  assert.equal(intoField("hi :shipit:", []), "hi :shipit:");
  assert.equal(intoField("no colons", [SHIPIT]), "no colons");
  assert.equal(outOfField("plain"), "plain");
});

void test("the native field learns each character's image", () => {
  assert.deepEqual(fieldEmoji([LGTM]), [
    { character: fieldCharacter(LGTM), url: LGTM.url },
  ]);
});

void test("the cursor stays just after a name typed in full", () => {
  const ship = fieldCharacter(emoji("shipit"));
  const typed = "Looks :shipit: ship";
  const converted = intoField(typed, [emoji("shipit")]);
  assert.equal(converted, `Looks ${ship} ship`);
  assert.equal(cursorAfter("Looks :shipit ship", typed, converted), 7);
  assert.equal(cursorAfter("hi :shipit", "hi :shipit:", `hi ${ship}`), 4);
});
