import assert from "node:assert/strict";
import { test } from "node:test";

import type { PickerSection } from "./emoji-catalog.ts";
import {
  CELL,
  gridOf,
  HEADER_HEIGHT,
  linesOf,
  PADDING,
  sectionAt,
} from "./emoji-lines.ts";

function section(key: string, count: number, title = key) {
  return {
    icon: "star",
    items: Array.from({ length: count }, (_, index) => ({
      key: `${key}${String(index)}`,
      kind: "unicode" as const,
      label: String(index),
      picked: { emoji: `${key}${String(index)}` },
    })),
    key,
    title,
  } satisfies PickerSection;
}

void test("sections become a title and rows, each starting where it's drawn", () => {
  const { lines, offsets, starts } = linesOf(
    [section("a", 5), section("b", 2)],
    4,
  );
  assert.deepEqual(
    lines.map((line) =>
      line.kind === "header" ? line.title : line.items.length,
    ),
    ["a", 4, 1, "b", 2],
  );
  assert.deepEqual(offsets, [
    0,
    HEADER_HEIGHT,
    HEADER_HEIGHT + CELL,
    HEADER_HEIGHT + CELL * 2,
    HEADER_HEIGHT * 2 + CELL * 2,
  ]);
  assert.deepEqual(
    starts.map((start) => start.offset),
    [0, HEADER_HEIGHT + CELL * 2],
  );
});

void test("an untitled section has rows only", () => {
  const { lines } = linesOf([section("results", 3, "")], 8);
  assert.deepEqual(
    lines.map((line) => line.kind),
    ["row"],
  );
});

void test("the section in view is the last one started", () => {
  const { starts } = linesOf([section("a", 9), section("b", 9)], 8);
  assert.equal(sectionAt(starts, 0), "a");
  assert.equal(sectionAt(starts, (starts[1]?.offset ?? 0) - 1), "b");
  assert.equal(sectionAt(starts, 10_000), "b");
});

void test("the grid fits whole cells and centers them", () => {
  const { columns, inset } = gridOf(393);
  assert.equal(columns, Math.floor((393 - PADDING * 2) / CELL));
  assert.equal(inset * 2 + columns * CELL, 393);
  assert.equal(gridOf(0).columns, 1);
});
