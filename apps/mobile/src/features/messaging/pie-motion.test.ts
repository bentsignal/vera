import assert from "node:assert/strict";
import { test } from "node:test";

import type { PieState } from "./pie-motion.ts";
import {
  DEFAULT_PIE,
  pieGone,
  pieLook,
  startPie,
  stepPie,
} from "./pie-motion.ts";

const FRAME = 1 / 60;

function run(state: PieState, seconds: number, each?: (s: PieState) => void) {
  let current = state;
  for (let t = 0; t < seconds; t += FRAME) {
    current = stepPie(current, FRAME);
    each?.(current);
  }
  return current;
}

void test("a jump in progress plays as a smooth fill, never a snap", () => {
  let previous = 0;
  let biggest = 0;
  run({ ...startPie(), target: 0.9 }, 2, (state) => {
    biggest = Math.max(biggest, state.shown - previous);
    previous = state.shown;
  });
  // No frame moves more than a whole fill's speed allows.
  assert.ok(biggest <= FRAME / DEFAULT_PIE.fillSeconds + 1e-9, String(biggest));
  assert.ok(previous > 0.89);
});

void test("it never goes backwards", () => {
  let previous = 0;
  let state = run({ ...startPie(), target: 0.6 }, 1);
  state = { ...state, target: 0.3 };
  run(state, 1, ({ shown }) => {
    assert.ok(shown >= previous - 1e-9);
    previous = shown;
  });
});

void test("an upload done at once still plays the whole fill, then holds", () => {
  const done = run({ ...startPie(), ended: "sent", target: 1 }, 0.3);
  assert.ok(done.shown > 0 && done.shown < 1, String(done.shown));
  assert.equal(done.leavingAt, undefined);
  const full = run(done, 1);
  assert.equal(full.shown, 1);
  assert.ok((full.leavingAt ?? 0) >= DEFAULT_PIE.minSeconds);
});

void test("it fades and shrinks as it goes, then is gone", () => {
  let state = run({ ...startPie(), ended: "sent", target: 1 }, 1.5);
  assert.ok(state.leavingAt !== undefined);
  const leaving = pieLook(stepPie(state, 0.15));
  assert.ok(leaving.opacity < 1 && leaving.scale < 1);
  state = run(state, 1);
  assert.equal(pieGone(state), true);
  assert.equal(pieLook(state).opacity, 0);
});

void test("a failure leaves at once, where it got to", () => {
  const halfway = run({ ...startPie(), target: 0.4 }, 2);
  const failed = stepPie({ ...halfway, ended: "failed" }, FRAME);
  assert.equal(failed.leavingAt, failed.age);
  assert.ok(failed.shown < 0.5);
});

void test("it comes in with a fade and a zoom", () => {
  const first = pieLook(stepPie(startPie(), FRAME));
  assert.ok(first.opacity < 0.5 && first.scale < 1);
  assert.deepEqual(pieLook(run(startPie(), 0.5)), { opacity: 1, scale: 1 });
});
