import assert from "node:assert/strict";
import { test } from "node:test";

import { MAX_BEFORE_DONE, uploadShare } from "./upload-pace.ts";

const MB = 1_000_000;

void test("an upload that reports nothing still moves", () => {
  const early = uploadShare(0, 20 * MB, 1);
  const later = uploadShare(0, 20 * MB, 10);
  assert.ok(early > 0 && later > early);
});

void test("bytes all handed over at once don't show it as done", () => {
  assert.equal(uploadShare(20 * MB, 20 * MB, 0.1), MAX_BEFORE_DONE);
});

void test("real progress ahead of the estimate wins", () => {
  assert.ok(Math.abs(uploadShare(10 * MB, 20 * MB, 0.5) - 0.5) < 1e-9);
});

void test("it never reaches the end on its own", () => {
  assert.ok(uploadShare(0, MB, 3600) <= MAX_BEFORE_DONE);
});
