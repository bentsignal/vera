import assert from "node:assert/strict";
import test from "node:test";

import { moveChannel } from "./channelOrder.ts";
import { space as readSpace } from "./spaceQueries.ts";
import { addChannel, MAYA, OWNER, setup } from "./spaceRoles.testing.ts";

type Context = Awaited<ReturnType<typeof setup>>["ctx"];

async function firstChannel(ctx: Context, spaceId: string) {
  const found = await readSpace(ctx, MAYA, spaceId);
  const [first] = found?.channels ?? [];
  assert.ok(first);
  return first.conversationId;
}

void test("managers move channels in the list", async () => {
  const { ctx, spaceId } = await setup();
  const a = await addChannel(ctx, spaceId, "a", 10);
  const b = await addChannel(ctx, spaceId, "b", 11);
  const c = await addChannel(ctx, spaceId, "c", 12);
  const d = await addChannel(ctx, spaceId, "d", 13);
  async function names() {
    const found = await readSpace(ctx, MAYA, spaceId);
    return found?.channels.map((channel) => channel.name).join(" ");
  }
  function move(conversationId: string, after: string | null, by = OWNER) {
    return moveChannel(ctx, by, { after, conversationId });
  }
  const general = await firstChannel(ctx, spaceId);
  await assert.rejects(move(d, a, MAYA), /SPACE_PERMISSION_REQUIRED/);
  await move(d, general);
  assert.equal(await names(), "general d a b c");
  await move(a, c);
  assert.equal(await names(), "general d b c a");
  await move(c, null);
  assert.equal(await names(), "c general d b a");
  // Where it already is, nothing moves.
  await move(general, c);
  await move(a, b);
  assert.equal(await names(), "c general d b a");

  // Moving between the same two over and over runs out of room between
  // them; the channels are numbered again and stay in order.
  for (let n = 0; n < 80; n += 1) {
    await move(n % 2 === 0 ? b : a, general);
  }
  assert.equal(await names(), "c general a b d");
});

void test("channels from before positions can be moved", async () => {
  const { ctx, spaceId } = await setup();
  await addChannel(ctx, spaceId, "a", 10);
  const b = await addChannel(ctx, spaceId, "b", 11);
  const rows = await ctx.db
    .query("conversations")
    .withIndex("by_space_position", (index) => index.eq("spaceId", spaceId))
    .collect();
  for (const row of rows) await ctx.db.patch(row._id, { position: undefined });
  await moveChannel(ctx, OWNER, { after: null, conversationId: b });
  const found = await readSpace(ctx, MAYA, spaceId);
  assert.deepEqual(
    found?.channels.map((channel) => [channel.name, channel.position]),
    [
      ["b", 0],
      ["a", 1],
      ["general", 2],
    ],
  );
});
