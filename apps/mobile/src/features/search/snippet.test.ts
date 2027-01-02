import assert from "node:assert/strict";
import { test } from "node:test";

import { searchWordsOf, snippetOf } from "./snippet.ts";

function shown(body: string, query: string) {
  return snippetOf(body, searchWordsOf(query))
    .map(({ match, text }) => (match ? `[${text}]` : text))
    .join("");
}

void test("marks each searched word where it starts a word, ignoring case", () => {
  assert.equal(
    shown("Pizza at Luigi's tonight?", "piz TONIGHT"),
    "[Piz]za at Luigi's [tonight]?",
  );
});

void test("doesn't mark a word found inside another", () => {
  assert.equal(shown("Spizza and pizza", "pizza"), "Spizza and [pizza]");
});

void test("cuts a long message so the first match shows near the start", () => {
  const body =
    "So I was thinking about what we talked about yesterday and the restaurant near the station is open late";
  assert.equal(
    shown(body, "restaurant"),
    "…yesterday and the [restaurant] near the station is open late",
  );
});

void test("puts a message on one line", () => {
  assert.equal(shown("one\n\ntwo  three", "two"), "one [two] three");
});

void test("search words are letters and digits, lowercased, once each", () => {
  assert.deepEqual(searchWordsOf("  Ice-cream, ICE 42 "), [
    "ice",
    "cream",
    "42",
  ]);
});
