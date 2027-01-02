import assert from "node:assert/strict";
import test from "node:test";

import type { Filter } from "./filters.ts";
import { compatibleChoices } from "./filter-choices.ts";
import { kinds } from "./filters.ts";

function chat(
  value: string,
  kind: "direct" | "group" | "channel",
  members: string[],
  account = "home",
) {
  return {
    option: { op: "in" as const, value, label: value, account },
    kind,
    members: new Set([account, ...members]),
  };
}
const maya = chat("maya", "direct", ["Maya"]);
const leo = chat("leo", "direct", ["Leo"]);
const group = chat("friends", "group", ["Maya", "Priya"]);
const channel = chat("general", "channel", ["Leo", "Priya"]);
const work = chat("general", "channel", ["Maya"], "work");
const all = [maya, leo, group, channel, work];
const chats = new Map(
  all.map((item) => [item.option.account + " " + item.option.value, item]),
);
const destinations = all.map((item) => item.option);
function from(value: string) {
  return { op: "from" as const, label: value, value };
}
const people = ["me", "Maya", "Leo", "Priya"].map(from);
function senders(...filters: Filter[]) {
  return compatibleChoices(people, filters, chats).map((item) => item.value);
}

void test("From narrows DMs, groups and channels by account, and Me keeps every chat", () => {
  assert.deepEqual(compatibleChoices(destinations, [from("Maya")], chats), [
    maya.option,
    group.option,
    work.option,
  ]);
  assert.deepEqual(
    compatibleChoices(destinations, [from("me")], chats),
    destinations,
  );
});
void test("In narrows From to the participants of that chat", () => {
  assert.deepEqual(senders(maya.option), ["me", "Maya"]);
  assert.deepEqual(senders(group.option), ["me", "Maya", "Priya"]);
  assert.deepEqual(senders(channel.option), ["me", "Leo", "Priya"]);
  assert.deepEqual(senders(work.option), ["me", "Maya"]);
});
void test("Is composes with From and In in either order", () => {
  const dm = { op: "is", value: "direct", label: "DM" } as const;
  assert.deepEqual(senders(dm), ["me", "Maya", "Leo"]);
  assert.deepEqual(compatibleChoices(destinations, [from("Maya"), dm], chats), [
    maya.option,
  ]);
  assert.deepEqual(
    compatibleChoices(kinds, [from("Priya")], chats).map((item) => item.value),
    ["group", "channel"],
  );
});
void test("a partial space roster cannot rule out a sender beyond the first page", () => {
  const space = { ...chat("large", "channel", ["Leo"]), partial: true };
  assert.deepEqual(
    compatibleChoices(
      [space.option],
      [from("Maya")],
      new Map([["home large", space]]),
    ),
    [space.option],
  );
});
