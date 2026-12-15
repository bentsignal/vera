import assert from "node:assert/strict";
import test from "node:test";

import { fakeCtx } from "./fakeCtx.ts";
import { quickReactions, setQuickReactions } from "./quickReactions.ts";
import { MAX_QUICK_REACTIONS } from "./emojiShapes.ts";

const ME = "me@vera.chat";
const YOU = "you@vera.chat";

void test("quick reactions are null until an account sets them", async () => {
  const { ctx } = fakeCtx({});
  assert.equal(await quickReactions(ctx, ME), null);
});

void test("an account's quick reactions are replaced in order, and only its own", async () => {
  const { ctx } = fakeCtx({});
  await setQuickReactions(ctx, ME, {
    reactions: [{ emoji: "❗" }, { emoji: "👍🏽" }],
  });
  await setQuickReactions(ctx, ME, {
    reactions: [{ emoji: "👨‍👩‍👧‍👦" }, { emoji: "🇯🇵" }, { emoji: "❗" }],
  });
  assert.deepEqual(await quickReactions(ctx, ME), {
    reactions: [{ emoji: "👨‍👩‍👧‍👦" }, { emoji: "🇯🇵" }, { emoji: "❗" }],
  });
  assert.equal(await quickReactions(ctx, YOU), null);
  await setQuickReactions(ctx, ME, { reactions: [] });
  assert.deepEqual(await quickReactions(ctx, ME), { reactions: [] });
});

void test("quick reactions must be valid, distinct, and few enough", async () => {
  const { ctx } = fakeCtx({});
  const invalid = [
    [{ emoji: "" }],
    [{ emoji: "a b" }],
    [{ emoji: "x".repeat(17) }],
    [{ emoji: "🔥" }, { emoji: "🔥" }],
    Array.from({ length: MAX_QUICK_REACTIONS + 1 }, (_, index) => ({
      emoji: String(index),
    })),
  ];
  for (const reactions of invalid) {
    await assert.rejects(setQuickReactions(ctx, ME, { reactions }));
  }
  assert.equal(await quickReactions(ctx, ME), null);
});
