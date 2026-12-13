import assert from "node:assert/strict";
import { test } from "node:test";

import type { Watch } from "./removal.ts";
import {
  LEAVING_FOR,
  leftOnPurpose,
  markLeaving,
  nextWatch,
  NOT_WATCHING,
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

const CLUB = { account: ME, spaceId: "space:club" };
const ART = { account: ME, spaceId: "space:art" };
const club = { name: "Book Club" };
const art = { name: "Art" };

/** The watch after each answer in turn. */
function watching(
  steps: readonly [typeof CLUB | null, { name: string } | null | undefined][],
) {
  return steps.reduce<Watch>(
    (watch, [space, answer]) => nextWatch(watch, space, answer),
    NOT_WATCHING,
  );
}

void test("the watched space answering none is lost, named as it was", () => {
  const watch = watching([
    [CLUB, club],
    [CLUB, null],
  ]);
  assert.deepEqual(watch.lost, { ...CLUB, name: "Book Club" });
});

void test("moving to a space that's already gone there loses nothing", () => {
  // From the club's screen to the art space, whose answer is already none.
  assert.equal(
    watching([
      [CLUB, club],
      [ART, null],
    ]).lost,
    null,
  );
  // Nor as another account.
  assert.equal(
    watching([
      [CLUB, club],
      [{ account: OTHER, spaceId: "space:club" }, null],
    ]).lost,
    null,
  );
  // Leaving the space's screens, then coming back to one that's gone.
  assert.equal(
    watching([
      [CLUB, club],
      [null, undefined],
      [CLUB, null],
    ]).lost,
    null,
  );
});

void test("no answer for a moment keeps what was known", () => {
  // Reconnecting: the space was there, then nothing, then it's gone.
  const watch = watching([
    [CLUB, club],
    [CLUB, undefined],
    [CLUB, null],
  ]);
  assert.deepEqual(watch.lost, { ...CLUB, name: "Book Club" });
});

void test("an answer that changes nothing gives back the same watch", () => {
  const watch = watching([[CLUB, club]]);
  assert.equal(nextWatch(watch, CLUB, club), watch);
  assert.equal(nextWatch(watch, CLUB, undefined), watch);
  assert.notEqual(nextWatch(watch, ART, art), watch);
});

void test("leaving on purpose is remembered once", () => {
  assert.equal(leftOnPurpose(ME, "space:club"), false);
  markLeaving(ME, "space:club");
  assert.equal(leftOnPurpose(OTHER, "space:club"), false);
  assert.equal(leftOnPurpose(ME, "space:club"), true);
  assert.equal(leftOnPurpose(ME, "space:club"), false);
});

void test("leaving on purpose is forgotten after a while", () => {
  // A mark the watcher never asked about (the screen closed first) can't
  // hide a real removal after joining again.
  markLeaving(ME, "space:club", 1_000);
  assert.equal(leftOnPurpose(ME, "space:club", 1_000 + LEAVING_FOR), false);
  markLeaving(ME, "space:club", 1_000);
  assert.equal(leftOnPurpose(ME, "space:club", 1_000 + LEAVING_FOR - 1), true);
});
