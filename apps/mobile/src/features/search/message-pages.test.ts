import assert from "node:assert/strict";
import test from "node:test";

import type { Page } from "./message-pages.ts";
import {
  hitsIn,
  mergePages,
  semanticQuery,
  stableOrder,
} from "./message-pages.ts";

function page(
  account: string,
  times: number[],
  next: string | null,
  moreScopes?: string,
) {
  const conversationId = "chat";
  return {
    account,
    found: {
      conversations: [
        {
          conversationId,
          kind: "direct",
          members: [],
          name: null,
          spaceId: null,
        },
      ],
      messages: times.map((sentAt) => ({
        sentAt,
        conversationId,
        body: "text",
        messageId: String(sentAt),
        authorId: "author",
        authorName: "Author",
        attachments: [],
        linkPreview: null,
      })),
      next,
      moreScopes,
    },
  } satisfies Page;
}

void test("advance the newest boundary first, including through pages without matches", () => {
  const a = page("a", [60, 30], "30:id");
  const b = page("b", [], "50:id", "later");
  const { scopes, next, through } = mergePages([a, b], [a, b]);
  assert.deepEqual(scopes, [{ account: "b", afterConversation: "later" }]);
  assert.equal(through, 50);
  assert.deepEqual(next, [
    { account: "b", afterConversation: undefined, cursor: "50:id" },
  ]);
  const later = page("b", [40], null);
  const pages = [a, b, later];
  const merged = mergePages(pages, [...pages, ...scopes]);
  assert.deepEqual(merged.scopes, []);
  assert.equal(merged.through, 30);
  assert.deepEqual(
    hitsIn(pages, merged.through).map((hit) => hit.key),
    ["a 60", "b 40", "a 30"],
  );
});

void test("keyword hits precede related hits, which keep their rank and never duplicate a row", () => {
  const related = { ...page("a", [3, 1, 2], null), related: ["x", "y", "z"] };
  const pages = [page("a", [1], null), page("b", [2], null), related];
  assert.deepEqual(
    hitsIn(pages, -Infinity).map((hit) => hit.key),
    ["b 2", "a 1", "a 3", "a 2"],
  );
});

void test("appending a page or refreshing a message preserves surviving rows in place", () => {
  const before = [
    { key: "first", text: "old" },
    { key: "removed", text: "gone" },
    { key: "semantic", text: "match" },
  ];
  const edited = { key: "first", text: "edited" };
  const added = { key: "new", text: "page 2" };
  const semantic = { key: "semantic", text: "match" };
  assert.deepEqual(stableOrder(before, [added, edited, semantic]), [
    edited,
    semantic,
    added,
  ]);
});

void test("codes and numbers stay literal while phrases can use both searches", () => {
  for (const text of ["", "!", "f", "12345", "qzxxg98765", "AB-123"])
    assert.equal(semanticQuery(text), false);
  for (const text of ["pet food", "12 Main St", "飛行機"])
    assert.equal(semanticQuery(text), true);
});
