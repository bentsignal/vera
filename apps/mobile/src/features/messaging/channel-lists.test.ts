import assert from "node:assert/strict";
import { test } from "node:test";
import type { Channel } from "@decentralized-convex/messages";

import {
  byPosition,
  positionAfter,
  withPin,
  withPinForEveryone,
  withPinOrder,
  withPinOrderForEveryone,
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
function mine(name: string) {
  return channel(name, { pinned: true, pinnedByCaller: true });
}
function shared(name: string) {
  return channel(name, { pinned: true, pinnedForEveryone: true });
}
function names(channels: readonly Channel[] | undefined) {
  return (channels ?? []).map((each) => each.name).join(" ");
}

const SPACE = {
  everyonePins: [shared("general"), shared("news")],
  pinnedChannels: [mine("games"), shared("general"), shared("news")],
};

void test("your pin goes after your others, and off again", () => {
  const next = withPin(SPACE, mine("music"));
  assert.equal(names(next.pinnedChannels), "games music general news");
  const off = withPin(next, channel("games"));
  assert.equal(names(off.pinnedChannels), "music general news");
});

void test("a space's pin comes back to its place, or last once reordered", () => {
  const off = withPin(SPACE, channel("general", { pinnedForEveryone: true }));
  assert.equal(names(off.pinnedChannels), "games news");
  const back = withPin({ ...SPACE, ...off }, shared("general"));
  assert.equal(names(back.pinnedChannels), "games general news");
  const reordered = withPinOrder({ ...SPACE, ...off }, ["news", "games"]);
  const last = withPin({ ...SPACE, ...reordered }, shared("general"));
  assert.equal(names(last.pinnedChannels), "news games general");
});

void test("pinning for everyone goes last, and leaves your own pin", () => {
  const next = withPinForEveryone(SPACE, shared("music"));
  assert.equal(names(next.everyonePins), "general news music");
  assert.equal(names(next.pinnedChannels), "games general news music");
  const both = withPinForEveryone(SPACE, {
    ...mine("games"),
    pinnedForEveryone: true,
  });
  assert.equal(names(both.pinnedChannels), "games general news");
  const off = withPinForEveryone(SPACE, channel("news"));
  assert.equal(names(off.everyonePins), "general");
  assert.equal(names(off.pinnedChannels), "games general");
});

void test("your page follows the space's order until you change it", () => {
  const follows = withPinOrderForEveryone(SPACE, ["news", "general"]);
  assert.equal(names(follows.pinnedChannels), "games news general");
  const own = withPinOrder(SPACE, ["general", "games", "news"]);
  const kept = withPinOrderForEveryone({ ...SPACE, ...own }, ["news"]);
  assert.equal(names(kept.everyonePins), "news general");
  assert.equal(names(kept.pinnedChannels), "general games news");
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
