import assert from "node:assert/strict";
import test from "node:test";

import { MAX_PINNED_CHANNELS } from "./protocol.ts";
import {
  orderPins,
  orderPinsForEveryone,
  pinChannel,
  pinChannelForEveryone,
} from "./spacePins.ts";
import { space as readSpace } from "./spaceQueries.ts";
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

async function pinnedNames(ctx: Context, spaceId: string, account = MAYA) {
  const found = await readSpace(ctx, account, spaceId);
  assert.ok(found);
  return (found.pinnedChannels ?? []).map((channel) => channel.name);
}

void test("a new space pins #general, and managers pin for everyone up to the limit", async () => {
  const { ctx, spaceId } = await setup();
  assert.deepEqual(await pinnedNames(ctx, spaceId), ["general"]);

  const games = await addChannel(ctx, spaceId, "games", 10);
  await assert.rejects(
    pinChannelForEveryone(ctx, MAYA, { conversationId: games, pinned: true }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await giveRole(ctx, spaceId, MOD, "Mods", ["manageChannels"], 20);
  await pinChannelForEveryone(ctx, MOD, {
    conversationId: games,
    pinned: true,
  });
  assert.deepEqual(await pinnedNames(ctx, spaceId), ["general", "games"]);

  for (let n = 2; n < MAX_PINNED_CHANNELS; n += 1) {
    const id = await addChannel(ctx, spaceId, `room-${n}`, 10 + n);
    await pinChannelForEveryone(ctx, OWNER, {
      conversationId: id,
      pinned: true,
    });
  }
  const extra = await addChannel(ctx, spaceId, "extra", 30);
  await assert.rejects(
    pinChannelForEveryone(ctx, OWNER, { conversationId: extra, pinned: true }),
    /TOO_MANY_PINNED/,
  );
  await pinChannelForEveryone(ctx, OWNER, {
    conversationId: games,
    pinned: false,
  });
  await pinChannelForEveryone(ctx, OWNER, {
    conversationId: extra,
    pinned: true,
  });
  const names = await pinnedNames(ctx, spaceId);
  assert.equal(names.length, MAX_PINNED_CHANNELS);
  assert.ok(!names.includes("games"));
  assert.ok(names.includes("extra"));
});

void test("your own pins come first, and only on your page", async () => {
  const { ctx, spaceId } = await setup();
  const games = await addChannel(ctx, spaceId, "games", 10);
  const music = await addChannel(ctx, spaceId, "music", 11);
  await pinChannel(ctx, MAYA, { conversationId: music, pinned: true });
  await pinChannel(ctx, MAYA, { conversationId: games, pinned: true });
  assert.deepEqual(await pinnedNames(ctx, spaceId), [
    "music",
    "games",
    "general",
  ]);
  assert.deepEqual(await pinnedNames(ctx, spaceId, MOD), ["general"]);

  // Pinned for everyone too, it's listed once, where they had it.
  await pinChannelForEveryone(ctx, OWNER, {
    conversationId: games,
    pinned: true,
  });
  assert.deepEqual(await pinnedNames(ctx, spaceId), [
    "music",
    "games",
    "general",
  ]);
  assert.deepEqual(await pinnedNames(ctx, spaceId, MOD), ["general", "games"]);

  // Taken off for everyone, it stays with who pinned it.
  await pinChannelForEveryone(ctx, OWNER, {
    conversationId: games,
    pinned: false,
  });
  assert.deepEqual(await pinnedNames(ctx, spaceId), [
    "music",
    "games",
    "general",
  ]);
  await deleteChannel(ctx, OWNER, { conversationId: music });
  assert.deepEqual(await pinnedNames(ctx, spaceId), ["games", "general"]);
});

void test("you can take the space's pins off your page and put them back", async () => {
  const { ctx, spaceId } = await setup();
  const found = await readSpace(ctx, MAYA, spaceId);
  const general = found?.channels[0]?.conversationId;
  assert.ok(general);
  await pinChannel(ctx, MAYA, { conversationId: general, pinned: false });
  assert.deepEqual(await pinnedNames(ctx, spaceId), []);
  assert.deepEqual(await pinnedNames(ctx, spaceId, MOD), ["general"]);
  const [channel] = (await readSpace(ctx, MAYA, spaceId))?.channels ?? [];
  assert.equal(channel?.pinned, undefined);
  assert.equal(channel?.pinnedForEveryone, true);

  // Back among the space's, not as one of their own.
  await pinChannel(ctx, MAYA, { conversationId: general, pinned: true });
  const [pinned] = (await readSpace(ctx, MAYA, spaceId))?.pinnedChannels ?? [];
  assert.equal(pinned?.pinned, true);
  assert.equal(pinned.pinnedByCaller, undefined);

  // One they pinned that the space pins too goes with one unpin.
  const games = await addChannel(ctx, spaceId, "games", 10);
  await pinChannel(ctx, MAYA, { conversationId: games, pinned: true });
  await pinChannelForEveryone(ctx, OWNER, {
    conversationId: games,
    pinned: true,
  });
  await pinChannel(ctx, MAYA, { conversationId: games, pinned: false });
  assert.deepEqual(await pinnedNames(ctx, spaceId), ["general"]);

  // Pinning for everyone puts it back on the page of who does it.
  await pinChannel(ctx, OWNER, { conversationId: games, pinned: false });
  await pinChannelForEveryone(ctx, OWNER, {
    conversationId: games,
    pinned: false,
  });
  await pinChannelForEveryone(ctx, OWNER, {
    conversationId: games,
    pinned: true,
  });
  assert.deepEqual(await pinnedNames(ctx, spaceId, OWNER), [
    "general",
    "games",
  ]);
});

void test("your own pins have their own limit, without deleted channels", async () => {
  const { ctx, spaceId } = await setup();
  const ids: string[] = [];
  for (let n = 0; n <= MAX_PINNED_CHANNELS; n += 1) {
    ids.push(await addChannel(ctx, spaceId, `room-${n}`, 10 + n));
  }
  const [first, ...rest] = ids;
  const last = rest.pop();
  assert.ok(first !== undefined && last !== undefined);
  for (const conversationId of [first, ...rest]) {
    await pinChannel(ctx, MAYA, { conversationId, pinned: true });
  }
  await assert.rejects(
    pinChannel(ctx, MAYA, { conversationId: last, pinned: true }),
    /TOO_MANY_PINNED/,
  );
  await deleteChannel(ctx, OWNER, { conversationId: first });
  await pinChannel(ctx, MAYA, { conversationId: last, pinned: true });
  assert.equal(
    (await pinnedNames(ctx, spaceId)).length,
    MAX_PINNED_CHANNELS + 1,
  );
});

void test("everyone orders their own page, and managers everyone's", async () => {
  const { ctx, spaceId } = await setup();
  const games = await addChannel(ctx, spaceId, "games", 10);
  const music = await addChannel(ctx, spaceId, "music", 11);
  const news = await addChannel(ctx, spaceId, "news", 12);
  const [first] = (await readSpace(ctx, MAYA, spaceId))?.channels ?? [];
  assert.ok(first);
  const general = first.conversationId;
  function pin(account: string, conversationId: string, pinned = true) {
    return pinChannel(ctx, account, { conversationId, pinned });
  }
  function pinAll(conversationId: string) {
    return pinChannelForEveryone(ctx, OWNER, { conversationId, pinned: true });
  }

  // The last pinned for everyone goes last, whatever its place in the list.
  await pinAll(music);
  await pinAll(games);
  assert.deepEqual(await pinnedNames(ctx, spaceId), [
    "general",
    "music",
    "games",
  ]);
  await assert.rejects(
    orderPinsForEveryone(ctx, MAYA, { conversationIds: [games], spaceId }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await orderPinsForEveryone(ctx, OWNER, {
    conversationIds: [games, general, music],
    spaceId,
  });
  assert.deepEqual(await pinnedNames(ctx, spaceId), [
    "games",
    "general",
    "music",
  ]);

  // Their own order mixes theirs with the space's, on their page only.
  await pin(MAYA, news);
  await orderPins(ctx, MAYA, {
    conversationIds: [games, news, general, music],
    spaceId,
  });
  assert.deepEqual(await pinnedNames(ctx, spaceId), [
    "games",
    "news",
    "general",
    "music",
  ]);
  assert.deepEqual(await pinnedNames(ctx, spaceId, MOD), [
    "games",
    "general",
    "music",
  ]);
  const found = await readSpace(ctx, MAYA, spaceId);
  assert.deepEqual(
    found?.everyonePins?.map((channel) => channel.name),
    ["games", "general", "music"],
  );

  // It holds when the space's changes; what's pinned after goes last, and
  // one of theirs after their others.
  await orderPinsForEveryone(ctx, OWNER, {
    conversationIds: [music, general, games],
    spaceId,
  });
  const lounge = await addChannel(ctx, spaceId, "lounge", 13);
  const offtopic = await addChannel(ctx, spaceId, "offtopic", 14);
  await pinAll(offtopic);
  await pin(MAYA, lounge);
  assert.deepEqual(await pinnedNames(ctx, spaceId), [
    "games",
    "news",
    "lounge",
    "general",
    "music",
    "offtopic",
  ]);

  // Back to their own, then the space's: it follows the space again.
  await orderPins(ctx, MAYA, {
    conversationIds: [lounge, news, music, general, games, offtopic],
    spaceId,
  });
  await orderPinsForEveryone(ctx, OWNER, {
    conversationIds: [offtopic],
    spaceId,
  });
  assert.deepEqual(await pinnedNames(ctx, spaceId), [
    "lounge",
    "news",
    "offtopic",
    "music",
    "general",
    "games",
  ]);
});
