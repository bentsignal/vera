import assert from "node:assert/strict";
import { test } from "node:test";

import type { PickerSection } from "./emoji-catalog.ts";
import {
  barOf,
  CELL,
  gridOf,
  HEADER_HEIGHT,
  linesOf,
  PADDING,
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

void test("an addable section ends with the add cell, on a row of its own when the last is full", () => {
  function rows(count: number) {
    const { lines } = linesOf([{ ...section("a", count), addable: true }], 4);
    return lines.flatMap((line) =>
      line.kind === "row" ? [[line.items.length, line.adds]] : [],
    );
  }
  assert.deepEqual(rows(0), [[0, true]]);
  assert.deepEqual(rows(3), [[3, true]]);
  assert.deepEqual(rows(4), [
    [4, false],
    [0, true],
  ]);
});

void test("every line knows its section", () => {
  const { lines } = linesOf([section("a", 9), section("b", 9)], 8);
  assert.deepEqual(
    lines.map((line) => line.section),
    ["a", "a", "a", "b", "b", "b"],
  );
});

void test("the grid fits whole cells and centers them", () => {
  const { columns, inset } = gridOf(393);
  assert.equal(columns, Math.floor((393 - PADDING * 2) / CELL));
  assert.equal(inset * 2 + columns * CELL, 393);
  assert.equal(gridOf(0).columns, 1);
});

void test("a group of sections shares one button in the bar", () => {
  const spaces = { group: "Your Spaces" };
  const sections = [
    section("mine", 1),
    { ...section("a", 1), ...spaces },
    { ...section("b", 1), ...spaces },
    section("smileys", 1),
  ];
  function keys(current?: string) {
    const bar = barOf(sections, current);
    return [bar.buttons.map(({ key }) => key), bar.current];
  }
  assert.deepEqual(keys("b"), [["mine", "a", "smileys"], "a"]);
  assert.deepEqual(keys("smileys"), [["mine", "a", "smileys"], "smileys"]);
});
