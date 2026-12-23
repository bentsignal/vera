import assert from "node:assert/strict";
import { test } from "node:test";

import { readPlaceOf, unreadState } from "./unread.ts";

const ME = "me@vera.chat";
const MAYA = "maya@vera.chat";

function message(id: string, sentAt: number, authorId = MAYA, deleted = false) {
  return {
    authorId,
    deleted: deleted ? true : undefined,
    id,
    sentAt: new Date(sentAt),
  };
}

const conversation = {
  kind: "group" as const,
  readAt: 100,
  unreadCount: 3,
  updatedAt: 400,
};

void test("nothing unread, or no place from the PDS, keeps no place", () => {
  assert.equal(readPlaceOf({ ...conversation, unreadCount: 0 }), null);
  assert.equal(readPlaceOf({ ...conversation, readAt: undefined }), null);
  // Marked unread after reading everything in it.
  assert.equal(
    readPlaceOf({ ...conversation, readAt: 400, unreadCount: 1 }),
    null,
  );
  assert.deepEqual(
    unreadState([message("a", 200)], {
      hasOlder: false,
      place: null,
      self: ME,
    }),
    { count: 0, firstId: undefined, label: "", reached: true },
  );
});

void test("counts others' messages since your place, up to opening", () => {
  const place = readPlaceOf(conversation);
  const messages = [
    message("read", 90),
    message("at-place", 100),
    message("first", 150),
    message("mine", 160, ME),
    message("deleted", 170, MAYA, true),
    message("second", 200),
    message("third", 400),
    // Arrived while it was open: seen as it came in.
    message("later", 500),
  ];
  assert.deepEqual(unreadState(messages, { hasOlder: true, place, self: ME }), {
    count: 3,
    firstId: "first",
    label: "3 unread",
    reached: true,
  });
});

void test("until loaded back to your place, a group says the PDS's count", () => {
  const place = readPlaceOf({ ...conversation, unreadCount: 120 });
  const state = unreadState([message("a", 300), message("b", 350)], {
    hasOlder: true,
    place,
    self: ME,
  });
  assert.deepEqual(state, {
    count: 120,
    firstId: undefined,
    label: "120 unread",
    reached: false,
  });
});

void test("a channel counts what's loaded until it reaches your place", () => {
  const place = readPlaceOf({
    ...conversation,
    kind: "channel",
    unreadCount: 1,
  });
  const messages = [message("a", 300), message("b", 350)];
  assert.equal(
    unreadState(messages, { hasOlder: true, place, self: ME }).label,
    "2+ unread",
  );
  assert.deepEqual(
    unreadState(messages, { hasOlder: false, place, self: ME }),
    { count: 2, firstId: "a", label: "2 unread", reached: true },
  );
});

void test("past 999 the pill stops counting", () => {
  const place = readPlaceOf({ ...conversation, unreadCount: 4200 });
  assert.equal(
    unreadState([message("a", 300)], { hasOlder: true, place, self: ME }).label,
    "999+ unread",
  );
});

void test("a count the PDS stopped at says there may be more", () => {
  const place = readPlaceOf({ ...conversation, unreadCount: 100 });
  const messages = [message("a", 300), message("b", 350)];
  assert.equal(
    unreadState(messages, { hasOlder: true, place, self: ME }).label,
    "100+ unread",
  );
});
