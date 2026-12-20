import assert from "node:assert/strict";
import { test } from "node:test";

import type { MessageLayout } from "../preferences/store.ts";
import { context, LEO, message } from "../native-list/map-rows.testing.ts";
import { nativeRows } from "../native-list/map-rows.ts";
import { newestFirst } from "./build-rows.ts";

// A thread's original yesterday evening, and its replies this morning.
const root = message("root", -12 * 60);
const replies = [message("a", 0), message("b", 1, { authorId: LEO })];

function keys(layout: MessageLayout) {
  return newestFirst(replies, layout, { replyCount: 2, root })
    .map((row) => row.key)
    .reverse();
}

void test("a stacked thread has no day separators", () => {
  assert.deepEqual(keys("stacked"), ["root", "replies", "a", "b"]);
});

void test("a thread in bubbles keeps its time headers", () => {
  assert.deepEqual(keys("bubbles"), [
    "time-root",
    "root",
    "replies",
    "time-a",
    "a",
    "b",
  ]);
});

void test('"New messages" goes over the oldest unread message, in place of its header', () => {
  const messages = [message("x", -12 * 60), message("y", 0), message("z", 1)];
  function keysFrom(unreadFrom: string) {
    return newestFirst(messages, "bubbles", undefined, { unreadFrom })
      .map((row) => row.key)
      .reverse();
  }
  assert.deepEqual(keysFrom("y"), ["time-x", "x", "unread", "y", "z"]);
  assert.deepEqual(keysFrom("z"), [
    "time-x",
    "x",
    "time-y",
    "y",
    "unread",
    "z",
  ]);
});

void test('the message under "New messages" starts a run', () => {
  const messages = [message("x", 0), message("y", 1), message("z", 2)];
  const rows = newestFirst(messages, "stacked", undefined, {
    unreadFrom: "y",
  }).reverse();
  const runs = rows.flatMap((row) =>
    row.type === "message" ? [[row.key, row.startsGroup, row.endsGroup]] : [],
  );
  assert.deepEqual(runs, [
    ["x", true, true],
    ["y", true, false],
    ["z", false, true],
  ]);
});

void test('"New messages" over a new day says the day, in one line', () => {
  function labels(layout: "bubbles" | "stacked", unreadFrom: string) {
    const messages = [message("a", -24 * 60), message("b", 0), message("c", 1)];
    const rows = nativeRows(
      newestFirst(messages, layout, undefined, { unreadFrom }),
      [],
      context({ layout }),
    );
    return rows.flatMap((row) => (row.kind === "header" ? [row.label] : []));
  }
  assert.deepEqual(labels("stacked", "b"), [
    "New messages · Today",
    "Yesterday",
  ]);
  assert.deepEqual(labels("stacked", "c"), [
    "New messages",
    "Today",
    "Yesterday",
  ]);
  const [bubbles] = labels("bubbles", "b");
  assert.match(bubbles ?? "", /^New messages · Today \d/);
});
