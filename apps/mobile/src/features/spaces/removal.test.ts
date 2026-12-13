import assert from "node:assert/strict";
import { test } from "node:test";

import {
  leftOnPurpose,
  markLeaving,
  screenSpace,
  wasRemoved,
} from "./removal.ts";

const ME = "me@vera.chat";
const OTHER = "other@vera.chat";

/** Each channel's space, as its conversation names it. */
const channels = new Map([
  ["channel:art", "space:art"],
  ["channel:books", "space:club"],
  ["channel:general", "space:club"],
]);

function spaceOf(_account: string, conversationId: string) {
  return channels.get(conversationId);
}

void test("the space's own screen, channels, and threads are inside it", () => {
  assert.deepEqual(screenSpace({ spaceId: "space:club" }, ME, spaceOf), {
    account: ME,
    spaceId: "space:club",
  });
  assert.deepEqual(
    screenSpace({ conversationId: "channel:books" }, ME, spaceOf),
    { account: ME, spaceId: "space:club" },
  );
  // A thread carries its channel's conversationId.
  assert.deepEqual(
    screenSpace(
      { conversationId: "channel:general", threadId: "thread:1" },
      ME,
      spaceOf,
    ),
    { account: ME, spaceId: "space:club" },
  );
});

void test("any channel is found, however many the space has", () => {
  // Lists like Home's Spaces carry only a space's first channels; the
  // screen's own channel names its space whatever its place.
  const many = new Map(
    Array.from({ length: 120 }, (_, index) => [
      `channel:${index}`,
      "space:big",
    ]),
  );
  assert.deepEqual(
    screenSpace({ conversationId: "channel:119" }, ME, (_, id) => many.get(id)),
    { account: ME, spaceId: "space:big" },
  );
});

void test("screens elsewhere aren't in a space; a route's account wins", () => {
  assert.equal(screenSpace({}, ME, spaceOf), null);
  // A direct message or group has no space.
  assert.equal(screenSpace({ conversationId: "direct:1" }, ME, spaceOf), null);
  assert.deepEqual(
    screenSpace({ account: OTHER, spaceId: "space:club" }, ME, spaceOf),
    { account: OTHER, spaceId: "space:club" },
  );
});

void test("a space is lost only when an answer says it's gone", () => {
  const space = { name: "Book Club", spaceId: "space:club" };
  assert.equal(wasRemoved(space, null), true);
  // Not answered yet, or still loading: nothing lost.
  assert.equal(wasRemoved(space, undefined), false);
  assert.equal(wasRemoved(undefined, null), false);
  assert.equal(wasRemoved(null, null), false);
  assert.equal(wasRemoved(space, space), false);
});

void test("leaving on purpose is remembered once", () => {
  assert.equal(leftOnPurpose(ME, "space:club"), false);
  markLeaving(ME, "space:club");
  assert.equal(leftOnPurpose(OTHER, "space:club"), false);
  assert.equal(leftOnPurpose(ME, "space:club"), true);
  assert.equal(leftOnPurpose(ME, "space:club"), false);
});
