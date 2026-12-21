import assert from "node:assert/strict";
import test from "node:test";

import { createdId } from "./naming.ts";
import { MAX_PINNED_CHANNELS } from "./protocol.ts";
import {
  space as readSpace,
  spaceChannels,
  spaceMembers,
} from "./spaceQueries.ts";
import {
  giveRole,
  MAYA,
  MOD,
  OWNER,
  setup,
  uuid,
} from "./spaceRoles.testing.ts";
import { createChannel, pinChannel } from "./spaces.ts";
import { updateChannel, updateSpace } from "./spaceUpdates.ts";

type Context = Awaited<ReturnType<typeof setup>>["ctx"];

async function addChannel(
  ctx: Context,
  spaceId: string,
  name: string,
  n: number,
) {
  const { conversationId } = await createChannel(ctx, OWNER, {
    conversationId: createdId("channel", OWNER, uuid(n)),
    name,
    spaceId,
  });
  return conversationId;
}

async function pinnedNames(ctx: Context, spaceId: string) {
  const found = await readSpace(ctx, MAYA, spaceId);
  assert.ok(found);
  return (found.pinnedChannels ?? []).map((channel) => channel.name);
}

void test("a new space pins #general, and managers pin up to the limit", async () => {
  const { ctx, spaceId } = await setup();
  assert.deepEqual(await pinnedNames(ctx, spaceId), ["general"]);

  const games = await addChannel(ctx, spaceId, "games", 10);
  await assert.rejects(
    pinChannel(ctx, MAYA, { conversationId: games, pinned: true }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await giveRole(ctx, spaceId, MOD, "Mods", ["manageChannels"], 20);
  await pinChannel(ctx, MOD, { conversationId: games, pinned: true });
  assert.deepEqual(await pinnedNames(ctx, spaceId), ["general", "games"]);

  for (let n = 2; n < MAX_PINNED_CHANNELS; n += 1) {
    const id = await addChannel(ctx, spaceId, `room-${n}`, 10 + n);
    await pinChannel(ctx, OWNER, { conversationId: id, pinned: true });
  }
  const extra = await addChannel(ctx, spaceId, "extra", 30);
  await assert.rejects(
    pinChannel(ctx, OWNER, { conversationId: extra, pinned: true }),
    /TOO_MANY_PINNED/,
  );
  await pinChannel(ctx, OWNER, { conversationId: games, pinned: false });
  await pinChannel(ctx, OWNER, { conversationId: extra, pinned: true });
  const names = await pinnedNames(ctx, spaceId);
  assert.equal(names.length, MAX_PINNED_CHANNELS);
  assert.ok(!names.includes("games"));
  assert.ok(names.includes("extra"));
});

void test("searching a space's channels and members", async () => {
  const { ctx, spaceId } = await setup();
  await addChannel(ctx, spaceId, "plan-trip", 10);
  await addChannel(ctx, spaceId, "games", 11);

  const channels = await spaceChannels(ctx, MAYA, { search: "tri", spaceId });
  assert.ok(channels);
  assert.deepEqual(
    channels.channels.map((channel) => channel.name),
    ["plan-trip"],
  );
  assert.equal(channels.next, null);
  // Blank searches page as usual.
  const all = await spaceChannels(ctx, MAYA, { search: " ", spaceId });
  assert.ok(all);
  assert.equal(all.channels.length, 3);

  const members = await spaceMembers(ctx, MAYA, { search: "ma", spaceId });
  assert.ok(members);
  assert.deepEqual(
    members.members.map((member) => member.accountId),
    [MAYA],
  );
  // Only members search.
  assert.equal(
    await spaceChannels(ctx, "stranger@vera.chat", { search: "g", spaceId }),
    null,
  );
});

void test("space and channel photos, set and cleared by those allowed", async () => {
  const { ctx, spaceId } = await setup();
  const photo = "https://media.vera.chat/prod/photo.jpg";
  await assert.rejects(
    updateSpace(ctx, MAYA, { photoUrl: photo, spaceId }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await assert.rejects(
    updateSpace(ctx, OWNER, { photoUrl: "http://x.example/a.jpg", spaceId }),
    /INVALID_PICTURE/,
  );
  await updateSpace(ctx, OWNER, {
    bannerUrl: photo,
    name: "Book Club",
    photoUrl: photo,
    spaceId,
  });
  let seen = await readSpace(ctx, MAYA, spaceId);
  assert.ok(seen);
  assert.equal(seen.name, "Book Club");
  assert.equal(seen.photoUrl, photo);
  assert.equal(seen.bannerUrl, photo);
  await updateSpace(ctx, OWNER, { bannerUrl: null, spaceId });
  seen = await readSpace(ctx, MAYA, spaceId);
  assert.ok(seen);
  assert.equal(seen.bannerUrl, undefined);

  const [first] = seen.channels;
  assert.ok(first);
  const general = first.conversationId;
  await updateChannel(ctx, OWNER, {
    conversationId: general,
    name: "Lobby",
    photoUrl: photo,
  });
  seen = await readSpace(ctx, MAYA, spaceId);
  assert.ok(seen);
  assert.deepEqual(
    seen.channels.map(({ name, photoUrl }) => ({ name, photoUrl })),
    [{ name: "lobby", photoUrl: photo }],
  );
});
