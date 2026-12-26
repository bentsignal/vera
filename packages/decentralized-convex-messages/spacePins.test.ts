import assert from "node:assert/strict";
import test from "node:test";

import { MAX_SPACE_PINS, SPACE_PREVIEW_SIZE } from "./protocol.ts";
import {
  orderPins,
  orderPinsForEveryone,
  pinChannel,
  pinChannelForEveryone,
} from "./spacePins.ts";
import { space as readSpace, spaces } from "./spaceQueries.ts";
import {
  addChannel,
  giveRole,
  MAYA,
  MOD,
  OWNER,
  setup,
} from "./spaceRoles.testing.ts";
import { deleteChannel } from "./spaces.ts";

type Context = Awaited<ReturnType<typeof setup>>["ctx"];

/** The names of a person's own pins, then of the space's. */
async function pins(ctx: Context, spaceId: string, account = MAYA) {
  const found = await readSpace(ctx, account, spaceId);
  assert.ok(found?.pinnedChannels && found.everyonePins);
  return [found.pinnedChannels, found.everyonePins].map((channels) =>
    channels.map((channel) => channel.name).join(" "),
  );
}

void test("a new space pins #general, and managers pin for everyone up to the limit", async () => {
  const { ctx, spaceId } = await setup();
  assert.deepEqual(await pins(ctx, spaceId), ["", "general"]);

  const games = await addChannel(ctx, spaceId, "games", 10);
  const music = await addChannel(ctx, spaceId, "music", 11);
  const news = await addChannel(ctx, spaceId, "news", 12);
  function pin(account: string, conversationId: string, pinned = true) {
    return pinChannelForEveryone(ctx, account, { conversationId, pinned });
  }
  await assert.rejects(pin(MAYA, games), /SPACE_PERMISSION_REQUIRED/);
  await giveRole(ctx, spaceId, MOD, "Mods", ["manageChannels"], 20);
  // The last pinned goes last, whatever its place in the channel list.
  await pin(MOD, music);
  await pin(OWNER, games);
  assert.equal(MAX_SPACE_PINS, 3);
  assert.deepEqual(await pins(ctx, spaceId), ["", "general music games"]);
  await assert.rejects(pin(OWNER, news), /TOO_MANY_PINNED/);
  await pin(OWNER, music, false);
  await pin(OWNER, news);
  assert.deepEqual(await pins(ctx, spaceId), ["", "general games news"]);
});

void test("your pins and the space's never change each other", async () => {
  const { ctx, spaceId } = await setup();
  const games = await addChannel(ctx, spaceId, "games", 10);
  const music = await addChannel(ctx, spaceId, "music", 11);
  await pinChannel(ctx, MAYA, { conversationId: music, pinned: true });
  await pinChannel(ctx, MAYA, { conversationId: games, pinned: true });
  assert.deepEqual(await pins(ctx, spaceId), ["music games", "general"]);
  assert.deepEqual(await pins(ctx, spaceId, MOD), ["", "general"]);

  // Pinned both ways, it's in both.
  await pinChannelForEveryone(ctx, OWNER, {
    conversationId: games,
    pinned: true,
  });
  assert.deepEqual(await pins(ctx, spaceId), ["music games", "general games"]);
  await pinChannel(ctx, MAYA, { conversationId: games, pinned: false });
  assert.deepEqual(await pins(ctx, spaceId), ["music", "general games"]);
  const found = await readSpace(ctx, MAYA, spaceId);
  assert.deepEqual(
    found?.channels.map(({ name, pinned, pinnedForEveryone }) => [
      name,
      pinned,
      pinnedForEveryone,
    ]),
    [
      ["general", undefined, true],
      ["games", undefined, true],
      ["music", true, undefined],
    ],
  );
  await pinChannel(ctx, MAYA, { conversationId: games, pinned: true });
  await pinChannelForEveryone(ctx, OWNER, {
    conversationId: games,
    pinned: false,
  });
  assert.deepEqual(await pins(ctx, spaceId), ["music games", "general"]);
  await deleteChannel(ctx, OWNER, { conversationId: music });
  assert.deepEqual(await pins(ctx, spaceId), ["games", "general"]);
});

void test("you pin as many as you like; lists of spaces have the first few", async () => {
  const { ctx, spaceId } = await setup();
  const count = SPACE_PREVIEW_SIZE + 5;
  for (let n = 0; n < count; n += 1) {
    const conversationId = await addChannel(ctx, spaceId, `room-${n}`, 10 + n);
    await pinChannel(ctx, MAYA, { conversationId, pinned: true });
  }
  const found = await readSpace(ctx, MAYA, spaceId);
  assert.equal(found?.pinnedChannels?.length, count);
  const [listed] = await spaces(ctx, MAYA);
  assert.equal(listed?.pinnedChannels?.length, SPACE_PREVIEW_SIZE);
});

void test("everyone orders their own pins, and managers the space's", async () => {
  const { ctx, spaceId } = await setup();
  const games = await addChannel(ctx, spaceId, "games", 10);
  const music = await addChannel(ctx, spaceId, "music", 11);
  const news = await addChannel(ctx, spaceId, "news", 12);
  for (const conversationId of [games, music, news]) {
    await pinChannel(ctx, MAYA, { conversationId, pinned: true });
  }
  await pinChannelForEveryone(ctx, OWNER, {
    conversationId: games,
    pinned: true,
  });

  // Ones left out go last, and unknown ones are ignored.
  await orderPins(ctx, MAYA, {
    conversationIds: [news, "gone", games],
    spaceId,
  });
  assert.deepEqual(await pins(ctx, spaceId), [
    "news games music",
    "general games",
  ]);
  await assert.rejects(
    orderPinsForEveryone(ctx, MAYA, { conversationIds: [games], spaceId }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await orderPinsForEveryone(ctx, OWNER, {
    conversationIds: [games],
    spaceId,
  });
  assert.deepEqual(await pins(ctx, spaceId), [
    "news games music",
    "games general",
  ]);
});
