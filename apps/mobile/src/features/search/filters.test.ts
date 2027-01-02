import assert from "node:assert/strict";
import test from "node:test";

import {
  contents,
  dateFilter,
  kinds,
  operators,
  requestFilters,
  resolve,
  resolveFilters,
  without,
} from "./filters.ts";

void test("ordinary names stay keywords and explicit operators compose", () => {
  assert.deepEqual(operators("Maya driving https://vera.chat/from:maya"), []);
  const input = 'from:"Maya Chen" driving is:dm has:image mentions:me';
  const choices = [
    ...contents,
    ...kinds,
    { op: "from" as const, label: "Maya Chen", value: "maya@vera.chat" },
    { op: "mentions" as const, label: "Me", value: "me" },
  ];
  const tokens = operators(input);
  const filters = tokens
    .map((token) => resolve(token, choices).match)
    .filter((item) => item !== undefined);
  assert.deepEqual(requestFilters(filters, "me@vera.chat"), {
    authorId: "maya@vera.chat",
    kind: "direct",
    has: ["image"],
    mentionId: "me@vera.chat",
  });
  assert.equal(tokens.reverse().reduce(without, input), "driving");
});

void test("suggestions distinguish people who share a name", () => {
  const [token] = operators("from:maya driving");
  assert.ok(token);
  const choices = ["Chen", "West"].map((label) => ({
    op: "from" as const,
    value: label,
    label: "Maya " + label,
  }));
  assert.equal(resolve(token, choices).match, undefined);
  assert.equal(resolve(token, choices).options.length, 2);
  assert.equal(resolve(token, choices.slice(0, 1)).match?.value, "Chen");
});

void test("date ranges include the last local day or year", () => {
  for (const [raw, since, until] of [
    ["2023..2025", new Date(2023, 0, 1), new Date(2026, 0, 1)],
    ["2024-02-29", new Date(2024, 1, 29), new Date(2024, 2, 1)],
    ["2025-03-08..2025-03-09", new Date(2025, 2, 8), new Date(2025, 2, 10)],
    ["<2024-05-01", undefined, new Date(2024, 4, 1)],
    [">2024", new Date(2025, 0, 1), undefined],
  ] as const) {
    const filter = dateFilter(raw);
    assert.ok(filter?.op === "date");
    assert.equal(filter.since, since?.getTime());
    assert.equal(filter.until, until?.getTime());
  }
  for (const raw of [
    "2023-02-29",
    "2024-13-01",
    "2025..2022",
    "2025..",
    "<2020..2021",
  ])
    assert.equal(dateFilter(raw), undefined);
});

void test("a tap before the debounce settles preserves the newest keywords", () => {
  const [token] = operators("driving from:");
  assert.ok(token);
  assert.equal(without("driving from:may tonight", token), "driving tonight");
  assert.equal(without("driving tonight", token), "driving tonight");
});

void test("a channel name resolves with or without a hash, within one account", () => {
  const chat = {
    op: "in" as const,
    label: "#general",
    value: "chat",
    account: "me@vera.chat",
  };
  for (const raw of ["in:general", "in:#general"]) {
    const [token] = operators(raw);
    assert.ok(token);
    assert.deepEqual(resolve(token, [chat]).match, chat);
    assert.equal(
      resolve(token, [chat, { ...chat, account: "other@vera.chat" }]).match,
      undefined,
    );
  }
});

void test("a sender after an open In picker still scopes the suggestions", () => {
  const maya = {
    op: "from" as const,
    label: "Maya",
    value: "maya@example.org",
  };
  const { pending, filters } = resolveFilters(
    operators("in: driving from:Maya"),
    [],
    [maya],
  );
  assert.equal(pending?.token.op, "in");
  assert.deepEqual(filters, [maya]);
});
