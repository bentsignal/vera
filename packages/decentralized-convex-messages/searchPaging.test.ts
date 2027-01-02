import assert from "node:assert/strict";
import test from "node:test";

import type { Doc } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";
import type { MessageFilters } from "./searchShapes.ts";
import {
  fixture,
  GROUP,
  ids,
  indexed,
  ME,
  message,
  OTHER_SPACE,
} from "./search.testing.ts";
import { searchMessages } from "./search.ts";
import { backfillBatch, indexText } from "./searchIndex.ts";

/** A group of mine with `count` messages saying "pizza", one a millisecond. */
async function busyGroup(count: number, { sameTime = false } = {}) {
  const fake = fixture({ filled: true });
  for (let index = 1; index <= count; index += 1) {
    await fake.ctx.db.insert(
      "messages",
      message(`p${index}`, GROUP, `pizza number ${index}`, {
        sentAt: sameTime ? 500 : 1000 + index,
      }),
    );
  }
  return indexed(fake);
}

async function everyPage(
  ctx: QueryCtx,
  args: { conversationId?: string; text: string; filters?: MessageFilters },
) {
  const pages: string[][] = [];
  let cursor: string | undefined;
  for (;;) {
    const found = await searchMessages(ctx, ME, { ...args, cursor });
    pages.push(ids(found));
    if (found.next === null) return pages;
    cursor = found.next;
  }
}

void test("pages through every match, newest first, none twice", async () => {
  const { ctx } = await busyGroup(130);
  const pages = await everyPage(ctx, { text: "pizza" });
  assert.ok(pages.length >= 3);
  assert.ok((pages[0]?.length ?? 0) >= 50);
  const all = pages.flat();
  const expected = [
    ...Array.from({ length: 130 }, (_, index) => `p${130 - index}`),
    "m8",
    "m7",
    "m4",
    "m2",
    "m1",
  ];
  assert.deepEqual(all, expected);
  // One conversation pages the same way.
  const one = await everyPage(ctx, { conversationId: GROUP, text: "pizza" });
  assert.deepEqual(one.flat(), [
    ...expected.filter((id) => id.startsWith("p")),
    "m7",
    "m2",
    "m1",
  ]);
});

void test("pages through messages sent at the same moment", async () => {
  const { ctx } = await busyGroup(120, { sameTime: true });
  const all = (await everyPage(ctx, { text: "pizza" })).flat();
  assert.equal(new Set(all).size, all.length);
  assert.equal(all.filter((id) => id.startsWith("p")).length, 120);
});

void test("the backfill indexes older messages once", async () => {
  const fake = fixture({ filled: true });
  const [first] = fake.rows("messages");
  assert.ok(first !== undefined);
  // One message indexed already, as one sent after the index deployed.
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- The fake's rows are untyped.
  await indexText(fake.ctx, first as unknown as Doc<"messages">);
  const before = fake.rows("searchText").length;
  let cursor: string | null = null;
  do cursor = await backfillBatch(fake.ctx, cursor);
  while (cursor !== null);
  const rows = fake.rows("searchText");
  const again = await indexed(fixture({ filled: true }));
  assert.equal(rows.length, again.rows("searchText").length);
  assert.ok(rows.length > before);
  assert.deepEqual(
    ids(await searchMessages(fake.ctx, ME, { text: "pizza tonight" })),
    ["m8", "m7", "m4", "m1"],
  );
});

void test("reads nothing from conversations the searcher can't read", async () => {
  const fake = fixture({ filled: true });
  for (let index = 1; index <= 200; index += 1) {
    await fake.ctx.db.insert(
      "messages",
      message(`s${index}`, OTHER_SPACE, `pizza secret ${index}`),
    );
  }
  const { ctx, documentsRead } = await indexed(fake);
  const start = documentsRead();
  const found = await searchMessages(ctx, ME, { text: "pizza" });
  assert.ok(ids(found).every((id) => !id.startsWith("s")));
  assert.ok(documentsRead() - start < 40);
});

void test("a match in the last of 550 extra conversations is reachable", async () => {
  const fake = fixture({ filled: true });
  for (let i = 0; i < 550; i++) {
    const conversationId = "group:vera.chat:more" + String(i).padStart(3, "0");
    await fake.ctx.db.insert("inboxEntries", {
      accountId: ME,
      conversationId,
      section: "chats",
      activityAt: i,
    });
    if (i === 549) {
      await fake.ctx.db.insert("conversations", {
        conversationId,
        kind: "group",
        name: "Older",
        createdBy: ME,
        updatedAt: 1,
      });
      await fake.ctx.db.insert("members", {
        accountId: ME,
        conversationId,
        lastReadAt: 0,
        muted: false,
        role: "member",
      });
      await fake.ctx.db.insert(
        "messages",
        message("m42", conversationId, "needle"),
      );
    }
  }
  const { ctx } = await indexed(fake);
  let afterConversation: string | undefined;
  const hits: string[] = [];
  let calls = 0;
  do {
    const page = await searchMessages(ctx, ME, {
      text: "needle",
      afterConversation,
    });
    hits.push(...ids(page));
    afterConversation = page.moreScopes;
    calls++;
  } while (afterConversation !== undefined);
  assert.equal(calls, 5);
  assert.deepEqual(hits, ["m42"]);
});

void test("a page with no matches can still lead to an older result", async () => {
  const { ctx } = await busyGroup(8001);
  const pages = await everyPage(ctx, { conversationId: GROUP, text: "Luigi" });
  assert.deepEqual(pages, [[], ["m1"]]);
});

void test("retains both date limits on every page, even without keywords", async () => {
  const { ctx } = await busyGroup(240);
  const pages = await everyPage(ctx, {
    text: "",
    filters: { since: 1021, until: 1171, kind: "group" },
  });
  assert.equal(pages.length, 3);
  assert.deepEqual(
    pages.flat(),
    Array.from({ length: 150 }, (_, i) => "p" + (170 - i)),
  );
});

void test("upgrades an old text-only entry without duplicating it", async () => {
  const fake = fixture({ filled: true });
  const first = message("m101", GROUP, "pizza");
  const id = await fake.ctx.db.insert("messages", first);
  await fake.ctx.db.insert("searchText", {
    message: id,
    position: "old",
    terms: " pizza ",
    conversationId: GROUP,
  });
  await backfillBatch(fake.ctx, null);
  const rows = fake.rows("searchText").filter((row) => row.message === id);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.authorId, first.authorId);
});
