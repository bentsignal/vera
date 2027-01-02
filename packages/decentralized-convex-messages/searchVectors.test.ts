import assert from "node:assert/strict";
import test from "node:test";

import { GROUP, ids, ME, setup } from "./search.testing.ts";
import { searchMessages } from "./search.ts";
import { reindexText } from "./searchIndex.ts";
import { saveEmbeddings } from "./searchVectors.ts";

const embedding = Array<number>(256).fill(0.1);
async function embedded() {
  const fake = await setup({ filled: true });
  const items = fake.rows("searchText").map((row) => {
    const source = fake.ctx.db.normalizeId("searchText", row._id);
    assert.ok(source);
    return { source, embedding };
  });
  await saveEmbeddings(fake.ctx, items);
  return { ...fake, items, related: items.map(({ source }) => source) };
}

void test("semantic candidates must still be readable, in scope and distinct from keywords", async () => {
  const { ctx, related, deleteRow, rows } = await embedded();
  const args = { text: "supper", related: [...related, "bad"] };
  assert.deepEqual(ids(await searchMessages(ctx, ME, args)), [
    "m1",
    "m2",
    "m4",
    "m7",
    "m8",
  ]);
  assert.deepEqual(
    ids(await searchMessages(ctx, ME, { ...args, text: "pizza" })),
    [],
  );
  assert.deepEqual(
    ids(await searchMessages(ctx, ME, { ...args, conversationId: GROUP })),
    ["m1", "m2", "m7"],
  );
  const membership = rows("spaceMembers").find((row) => row.accountId === ME);
  assert.ok(membership);
  await deleteRow(membership._id);
  assert.deepEqual(ids(await searchMessages(ctx, ME, args)), [
    "m1",
    "m2",
    "m7",
  ]);
});

void test("edits and deletes discard vectors, including a delayed response for an earlier version", async () => {
  const { ctx, items, related, rows } = await embedded();
  const first = items[0];
  assert.ok(first);
  const row = await ctx.db.get(first.source);
  assert.ok(row);
  const message = await ctx.db.get(row.message);
  assert.ok(message);
  const edited = { ...message, body: "A different subject" };
  await ctx.db.patch(row.message, { body: edited.body });
  await reindexText(ctx, message, edited);
  await saveEmbeddings(ctx, items);
  assert.equal(rows("searchVectors").length, items.length - 1);
  const args = { text: "supper", related };
  assert.ok(!ids(await searchMessages(ctx, ME, args)).includes("m1"));
  const current = await ctx.db
    .query("searchText")
    .withIndex("by_message", (q) => q.eq("message", message._id))
    .unique();
  assert.ok(current);
  const item = { source: current._id, embedding };
  await saveEmbeddings(ctx, [item]);
  assert.equal(rows("searchVectors").length, items.length);
  await reindexText(ctx, edited, null);
  await saveEmbeddings(ctx, [item]);
  assert.equal(rows("searchVectors").length, items.length - 1);
});
