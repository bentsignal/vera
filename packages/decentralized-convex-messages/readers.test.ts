import assert from "node:assert/strict";
import test from "node:test";
import type { TestContext } from "node:test";

import { badgeCount } from "./badges.ts";
import { markRead } from "./conversations.ts";
import { READING_TIMEOUT } from "./protocol.ts";
import { pushPlan, setReading } from "./readers.ts";
import { GROUP, LEO, MAYA, ME, setup } from "./threads.testing.ts";
import { markThreadRead } from "./threads.ts";

// Issue #372: someone reads a new message in the open app, puts the app
// away a moment later, and the push for that message, which arrives
// after the app showed it, pops up anyway.

type Fake = ReturnType<typeof setup>;

/** When each other member's push for the message goes (see `pushPlan`). */
async function plan(fake: Fake, messageId: string, held?: string[]) {
  const message = await fake.ctx.db
    .query("messages")
    .withIndex("by_message", (index) => index.eq("messageId", messageId))
    .unique();
  assert.ok(message !== null);
  return Object.fromEntries(
    await pushPlan(fake.ctx, message, [MAYA, LEO], held),
  );
}

/** Maya's app shows the group (or a thread in it). */
function mayaReads(fake: Fake, threadId?: string) {
  return setReading(fake.ctx, MAYA, { conversationId: GROUP, threadId });
}

/** Maya's app marks the group read through `readAt`. */
function mayaMarks(fake: Fake, readAt: number) {
  return markRead(fake.ctx, MAYA, { conversationId: GROUP, readAt });
}

function mayasBadge(fake: Fake) {
  return badgeCount(fake.ctx, MAYA, { mentions: true, threads: true }, [
    "chats",
  ]);
}

/** Seconds pass, as for a push's hold. */
function later(t: TestContext) {
  t.mock.timers.tick(4000);
}

void test("a push to someone reading its conversation waits, and isn't sent once they read it", async (t) => {
  const fake = setup(t);
  await mayaReads(fake);
  const sent = await fake.say(ME, "hi");
  // Before, Maya's push went out at once and reached her phone after the
  // open app had shown her the message.
  assert.deepEqual(await plan(fake, "hi"), { [LEO]: "now", [MAYA]: "hold" });
  // Her app shows it and marks it read, then she puts the app away.
  await mayaMarks(fake, sent.sentAt);
  later(t);
  assert.deepEqual(await plan(fake, "hi", [MAYA]), { [MAYA]: "skip" });
  // Her badge doesn't count what she read.
  assert.equal(await mayasBadge(fake), 0);
});

void test("a held push is sent if they don't read it", async (t) => {
  const fake = setup(t);
  await mayaReads(fake);
  await fake.say(ME, "hi");
  later(t);
  assert.deepEqual(await plan(fake, "hi", [MAYA]), { [MAYA]: "now" });
  assert.equal(await mayasBadge(fake), 1);
});

void test("someone who read it before the push was sent gets none", async (t) => {
  const fake = setup(t);
  await mayaReads(fake);
  const sent = await fake.say(ME, "hi");
  await mayaMarks(fake, sent.sentAt);
  assert.equal((await plan(fake, "hi"))[MAYA], "skip");
});

void test("a conversation stops counting as on screen when the app stops saying so", async (t) => {
  const fake = setup(t);
  await mayaReads(fake);
  t.mock.timers.tick(READING_TIMEOUT);
  await fake.say(ME, "hi");
  assert.equal((await plan(fake, "hi"))[MAYA], "now");
});

void test("a thread on screen holds its own replies, not the conversation's messages", async (t) => {
  const fake = setup(t);
  await fake.say(ME, "root");
  await fake.say(MAYA, "first", "root");
  // (Each message here comes a minute after the last.)
  await fake.say(ME, "kept", "root", { threadOnly: true });
  await mayaReads(fake, "root");
  assert.equal((await plan(fake, "kept"))[MAYA], "hold");
  await fake.say(ME, "elsewhere");
  await mayaReads(fake, "root");
  assert.equal((await plan(fake, "elsewhere"))[MAYA], "now");
  const kept = await fake.ctx.db
    .query("messages")
    .withIndex("by_message", (index) => index.eq("messageId", "kept"))
    .unique();
  assert.ok(kept !== null);
  await markThreadRead(fake.ctx, MAYA, {
    conversationId: GROUP,
    readAt: kept.sentAt,
    threadId: "root",
  });
  assert.deepEqual(await plan(fake, "kept", [MAYA]), { [MAYA]: "skip" });
});

void test("an app that doesn't say what's on screen gets its pushes, read or not", async (t) => {
  // Apps from before `setReading` mark read while in the background.
  const fake = setup(t);
  const sent = await fake.say(ME, "hi");
  await mayaMarks(fake, sent.sentAt);
  assert.equal((await plan(fake, "hi"))[MAYA], "now");
});

void test("the same place is written at most every 30 seconds, a new one every 2", async (t) => {
  const fake = setup(t);
  await fake.say(ME, "root");
  await fake.say(MAYA, "first", "root");
  async function row() {
    const found = await fake.ctx.db
      .query("readers")
      .withIndex("by_account_conversation", (index) =>
        index.eq("accountId", MAYA).eq("conversationId", GROUP),
      )
      .unique();
    assert.ok(found !== null);
    return { at: found.at, threadId: found.threadId };
  }
  await mayaReads(fake);
  const first = await row();
  // Too soon for anything.
  await mayaReads(fake, "root");
  await mayaReads(fake);
  assert.deepEqual(await row(), first);
  // A move to the thread counts after 2 seconds.
  t.mock.timers.tick(2_000);
  await mayaReads(fake, "root");
  assert.deepEqual(await row(), { at: first.at + 2_000, threadId: "root" });
  // Staying there doesn't write again until 30 seconds have passed.
  t.mock.timers.tick(2_000);
  await mayaReads(fake, "root");
  assert.deepEqual(await row(), { at: first.at + 2_000, threadId: "root" });
  t.mock.timers.tick(28_000);
  await mayaReads(fake, "root");
  assert.deepEqual(await row(), { at: first.at + 32_000, threadId: "root" });
});

void test("a thread on screen must be the conversation's", async (t) => {
  const fake = setup(t);
  await fake.say(ME, "root");
  await fake.say(MAYA, "first", "root");
  const thread = await fake.ctx.db
    .query("threads")
    .withIndex("by_thread", (index) => index.eq("threadId", "root"))
    .unique();
  assert.ok(thread !== null);
  // As if it were another conversation's thread.
  await fake.ctx.db.patch(thread._id, { conversationId: "group:vera.chat:2" });
  await assert.rejects(mayaReads(fake, "root"), /INVALID_THREAD/);
  await assert.rejects(mayaReads(fake, "x".repeat(321)), /INVALID_THREAD/);
});
