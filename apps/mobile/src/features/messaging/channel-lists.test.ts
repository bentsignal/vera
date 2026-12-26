import assert from "node:assert/strict";
import { test } from "node:test";
import type { Channel } from "@decentralized-convex/messages";

import {
  byPosition,
  inOrder,
  positionAfter,
  withPin,
} from "./channel-lists.ts";

function channel(name: string, fields: Partial<Channel> = {}) {
  return {
    conversationId: name,
    name,
    position: 0,
    unreadCount: 0,
    ...fields,
  } satisfies Channel;
}
function names(channels: readonly Channel[] | undefined) {
  return (channels ?? []).map((each) => each.name).join(" ");
}

void test("a pin goes after the others, and off again", () => {
  const pins = [channel("general"), channel("news")];
  assert.equal(names(withPin(pins, channel("a"), true)), "general news a");
  assert.equal(names(withPin(pins, channel("general"), false)), "news");
  assert.equal(names(withPin(undefined, channel("a"), true)), "a");
});

void test("pins go in a new order, ones it leaves out last", () => {
  const pins = ["a", "b", "c"].map((name) => channel(name));
  assert.equal(names(inOrder(pins, ["c", "gone", "a"])), "c a b");
});

void test("a moved channel's position is between its neighbors'", () => {
  const list = ["a", "b", "c"].map((name, position) =>
    channel(name, { position }),
  );
  function move(conversationId: string, after: string | null) {
    const position = positionAfter(list, { after, conversationId });
    return names(
      byPosition(
        list.map((each) =>
          each.name === conversationId ? { ...each, position } : each,
        ),
      ),
    );
  }
  assert.equal(move("c", null), "c a b");
  assert.equal(move("c", "a"), "a c b");
  assert.equal(move("a", "c"), "b c a");
  assert.equal(move("b", "a"), "a b c");
});
