import assert from "node:assert/strict";
import { test } from "node:test";

import { moved } from "../../lib/moved.ts";
import { slotAt, slotPosition } from "./reorder.ts";

void test("moving an item shifts the ones between", () => {
  assert.deepEqual(moved(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(moved(["a", "b", "c", "d"], 3, 1), ["a", "d", "b", "c"]);
  assert.deepEqual(moved(["a", "b"], 1, 1), ["a", "b"]);
});

void test("slots fill rows left to right", () => {
  assert.deepEqual(slotPosition(0, 4, 40), { x: 0, y: 0 });
  assert.deepEqual(slotPosition(5, 4, 40), { x: 40, y: 40 });
});

void test("a point finds the slot under it, kept within the grid", () => {
  const grid = { cell: 40, columns: 4, count: 6 };
  assert.equal(slotAt(45, 10, grid), 1);
  assert.equal(slotAt(45, 50, grid), 5);
  assert.equal(slotAt(150, 50, grid), 5);
  assert.equal(slotAt(-20, -20, grid), 0);
  assert.equal(slotAt(500, 500, grid), 5);
});
