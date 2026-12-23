import assert from "node:assert/strict";
import test from "node:test";

import { addChannelBatch, joinBatch } from "./inboxMembers.ts";
import { getConversation } from "./model.ts";
import { createdId } from "./naming.ts";
import { MAX_INBOX_CHANNELS } from "./protocol.ts";
import { MAYA, OWNER, setup, URL, uuid } from "./spaceRoles.testing.ts";
import { createChannel } from "./spaces.ts";
import { updateChannel } from "./spaceUpdates.ts";

const NEWCOMER = "newcomer@vera.chat";

type Fake = Awaited<ReturnType<typeof setup>>;

function memberRow(fake: Fake, accountId: string, conversationId: string) {
  return fake
    .rows("members")
    .find(
      (row) =>
        row.accountId === accountId && row.conversationId === conversationId,
    );
}

function entrySection(fake: Fake, accountId: string, conversationId: string) {
  return fake
    .rows("inboxEntries")
    .find(
      (row) =>
        row.accountId === accountId && row.conversationId === conversationId,
    )?.section;
}

void test("a new channel starts everyone hidden and muted unless it says otherwise", async () => {
  const fake = await setup();
  const { ctx, spaceId } = fake;
  const { conversationId: games } = await createChannel(ctx, OWNER, {
    conversationId: createdId("channel", OWNER, uuid(10)),
    name: "games",
    spaceId,
  });
  await addChannelBatch(ctx, games, undefined);
  const maya = memberRow(fake, MAYA, games);
  assert.ok(maya);
  assert.equal(maya.hiddenFromInbox, true);
  assert.equal(maya.alerts, "none");
  assert.equal(entrySection(fake, MAYA, games), "hidden");

  const { conversationId: news } = await createChannel(ctx, OWNER, {
    conversationId: createdId("channel", OWNER, uuid(11)),
    joinMuted: false,
    joinShowsInInbox: true,
    name: "news",
    spaceId,
  });
  await addChannelBatch(ctx, news, undefined);
  assert.equal(memberRow(fake, MAYA, news), undefined);
  assert.equal(entrySection(fake, MAYA, news), "channels");
});

void test("at most three channels show in a new member's Inbox; #general counts", async () => {
  const { ctx, spaceId } = await setup();
  const made: string[] = [];
  // #general is one; the space can show two more.
  for (let n = 1; n < MAX_INBOX_CHANNELS; n += 1) {
    const { conversationId } = await createChannel(ctx, OWNER, {
      conversationId: createdId("channel", OWNER, uuid(10 + n)),
      joinShowsInInbox: true,
      name: `room-${n}`,
      spaceId,
    });
    made.push(conversationId);
  }
  await assert.rejects(
    createChannel(ctx, OWNER, {
      conversationId: createdId("channel", OWNER, uuid(20)),
      joinShowsInInbox: true,
      name: "extra",
      spaceId,
    }),
    /TOO_MANY_INBOX_CHANNELS/,
  );
  const { conversationId: quiet } = await createChannel(ctx, OWNER, {
    conversationId: createdId("channel", OWNER, uuid(21)),
    name: "quiet",
    spaceId,
  });
  await assert.rejects(
    updateChannel(ctx, OWNER, {
      conversationId: quiet,
      joinShowsInInbox: true,
    }),
    /TOO_MANY_INBOX_CHANNELS/,
  );
  // Saving one that already shows is fine, and turning one off makes room.
  const [first] = made;
  assert.ok(first);
  await updateChannel(ctx, OWNER, {
    conversationId: first,
    joinShowsInInbox: true,
  });
  await updateChannel(ctx, OWNER, {
    conversationId: first,
    joinShowsInInbox: false,
  });
  await updateChannel(ctx, OWNER, {
    conversationId: quiet,
    joinShowsInInbox: true,
  });
});

void test("changing a channel's settings only changes what later joiners start with", async () => {
  const fake = await setup();
  const { ctx, spaceId } = fake;
  const { conversationId: games } = await createChannel(ctx, OWNER, {
    conversationId: createdId("channel", OWNER, uuid(10)),
    name: "games",
    spaceId,
  });
  await addChannelBatch(ctx, games, undefined);
  await updateChannel(ctx, OWNER, { conversationId: games, joinMuted: false });
  assert.equal(memberRow(fake, MAYA, games)?.alerts, "none");

  await ctx.db.insert("spaceMembers", {
    accountId: NEWCOMER,
    role: "member",
    spaceId,
  });
  await joinBatch(ctx, spaceId, NEWCOMER, undefined);
  const joined = memberRow(fake, NEWCOMER, games);
  assert.ok(joined);
  assert.equal(joined.hiddenFromInbox, true);
  assert.equal(joined.muted, false);
  assert.equal(joined.alerts, undefined);
  assert.equal(entrySection(fake, NEWCOMER, games), "hidden");
  // #general, from before these settings, shows and isn't muted.
  const general = createdId("channel", OWNER, uuid(1));
  assert.equal(memberRow(fake, NEWCOMER, general), undefined);
  assert.equal(entrySection(fake, NEWCOMER, general), "channels");
});

void test("a channel can be made with a photo", async () => {
  const { ctx, spaceId } = await setup();
  const { conversationId } = await createChannel(ctx, OWNER, {
    conversationId: createdId("channel", OWNER, uuid(10)),
    name: "art",
    photoUrl: URL,
    spaceId,
  });
  const made = await getConversation(ctx, conversationId);
  assert.equal(made?.photoUrl, URL);
  await assert.rejects(
    createChannel(ctx, OWNER, {
      conversationId: createdId("channel", OWNER, uuid(11)),
      name: "bad",
      photoUrl: "http://media.vera.chat/a.png",
      spaceId,
    }),
    /INVALID_PICTURE/,
  );
});
