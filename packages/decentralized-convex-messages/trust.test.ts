import assert from "node:assert/strict";
import test from "node:test";

import type { Message } from "./shapes.ts";
import { messagesProtocol } from "./protocol.ts";

// What a lying PDS (liar.test) can't make the app believe: messages,
// reactions, typing, and threads as accounts on other servers.

const { queries } = messagesProtocol;
const fromLiar = {
  owns: (accountId: string) => accountId.endsWith("@liar.test"),
};

function message(authorId: string, fields: Partial<Message> = {}): Message {
  return {
    attachments: [],
    authorId,
    authorName: authorId,
    body: "hi",
    conversationId: "c",
    linkPreview: null,
    messageId: `${authorId}-1`,
    sentAt: 1,
    ...fields,
  };
}

type Rule = (
  value: unknown,
  source: {
    args: Record<string, unknown>;
    owns: (accountId: string) => boolean;
    home: boolean;
    routes?: ReadonlySet<string>;
  },
) => unknown;

/** What `name`'s rule believes of `value` from liar.test's PDS. */
function trust<Value>(
  name: keyof typeof queries,
  value: Value,
  args: Record<string, unknown> = { conversationId: "c" },
  routes?: ReadonlySet<string>,
  home = false,
): Value {
  const operation: { trust?: unknown } = queries[name];
  assert.ok(
    operation.trust !== undefined,
    `${name} says what a PDS is believed about`,
  );
  // Each rule is checked with what a lying PDS could send, typed as its result.
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
  const rule = operation.trust as Rule;
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
  return rule.call(operation, value, {
    args,
    home,
    routes,
    ...fromLiar,
  }) as Value;
}

void test("every query gathered from several PDSs says what each is believed about", () => {
  for (const name of [
    "list",
    "reactions",
    "thread",
    "threadSummaries",
    "threads",
    "typing",
  ] as const) {
    assert.ok(queries[name].trust !== undefined, name);
  }
});

void test("a page leaves out messages a PDS sends as another server's accounts", () => {
  const forged = message("maya@vera.chat", {
    // Even reusing a real message's ID.
    messageId: "maya@vera.chat-1",
  });
  const own = message("mallory@liar.test");
  assert.deepEqual(
    trust("list", {
      hasNewer: false,
      hasOlder: false,
      messages: [forged, own],
    }),
    { hasNewer: false, hasOlder: false, messages: [own] },
  );
});

void test("a reply keeps who it quotes on another server, not the quoted words", () => {
  const reply = message("mallory@liar.test", {
    quote: {
      authorId: "maya@vera.chat",
      body: "words Maya never wrote",
      messageId: "maya-1",
    },
  });
  const page = trust("list", {
    hasNewer: false,
    hasOlder: false,
    messages: [reply],
  });
  assert.deepEqual(page.messages[0]?.quote, {
    authorId: "maya@vera.chat",
    body: "",
    messageId: "maya-1",
  });
});

void test("a thread's original is believed only from its author's PDS", () => {
  const page = trust("thread", {
    hasNewer: false,
    hasOlder: false,
    messages: [message("maya@vera.chat"), message("mallory@liar.test")],
    root: message("maya@vera.chat"),
  });
  assert.equal(page.root, null);
  assert.deepEqual(
    page.messages.map(({ authorId }) => authorId),
    ["mallory@liar.test"],
  );
});

void test("reactions and typing come only from their own accounts' PDS", () => {
  function reaction(accountId: string) {
    return { accountId, emoji: "👍", messageId: "m", reactedAt: 1 };
  }
  assert.deepEqual(
    trust("reactions", [
      reaction("maya@vera.chat"),
      reaction("mallory@liar.test"),
    ]),
    [reaction("mallory@liar.test")],
  );
  function typist(accountId: string) {
    return { accountId, expiresIn: 1, startedAt: 1, typedAt: 1 };
  }
  assert.deepEqual(
    trust("typing", [typist("maya@vera.chat"), typist("mallory@liar.test")]),
    [typist("mallory@liar.test")],
  );
});

void test("thread counts name only a PDS's own repliers", () => {
  assert.deepEqual(
    trust("threadSummaries", [
      {
        lastReplyAt: 1,
        replyCount: 40,
        repliers: ["maya@vera.chat"],
        threadId: "t1",
      },
      {
        lastReplyAt: 1,
        replyCount: 2,
        repliers: ["maya@vera.chat", "mallory@liar.test"],
        threadId: "t2",
      },
    ]),
    [
      {
        lastReplyAt: 1,
        replyCount: 2,
        repliers: ["mallory@liar.test"],
        threadId: "t2",
      },
    ],
  );
});

void test("thread lists leave out another server's originals and repliers", () => {
  const listing = {
    conversationId: "c",
    following: true,
    lastReadAt: null,
    lastReplyAt: 1,
    replyCount: 9,
    repliers: ["maya@vera.chat"],
    root: message("maya@vera.chat"),
    threadId: "t",
    unreadCount: 1,
  };
  assert.deepEqual(trust("threads", { hasMore: false, threads: [listing] }), {
    hasMore: false,
    threads: [],
  });
  const ownRoot = { ...listing, root: message("mallory@liar.test") };
  assert.deepEqual(
    trust("threads", { hasMore: false, threads: [ownRoot] }).threads,
    [{ ...ownRoot, replyCount: 0, repliers: [], unreadCount: 0 }],
  );
});

void test("remote rows must name participants routed by home, including in large channels", () => {
  const args = { conversationId: "channel:vera.chat:general" };
  const member = "zed@liar.test";
  const other = "other@liar.test";
  const routes = new Set(
    Array.from({ length: 500 }, (_, index) => `member${index}@vera.chat`),
  );
  routes.add(member);
  const genuine = message(member, args);
  const outsider = message(other, args);
  const elsewhere = message(member, { conversationId: "elsewhere" });
  const page = { messages: [outsider, elsewhere, genuine] };
  assert.deepEqual(trust("list", page, args, routes).messages, [genuine]);
  assert.deepEqual(trust("thread", { ...page, root: outsider }, args, routes), {
    messages: [genuine],
    root: null,
  });
  const accounts = [
    { accountId: member, emoji: "👍" },
    { accountId: other, emoji: "👍" },
  ];
  for (const name of ["typing", "reactions"] as const) {
    assert.deepEqual(trust(name, accounts, args, routes), [
      { accountId: member, emoji: "👍" },
    ]);
  }
  const summary = { repliers: [other, member], threadId: "t" };
  assert.deepEqual(trust("threadSummaries", [summary], args, routes), [
    { ...summary, repliers: [member] },
  ]);
  const listing = { ...args, ...summary, root: outsider };
  assert.deepEqual(
    trust("threads", { threads: [listing] }, args, routes).threads,
    [{ ...listing, root: null, repliers: [member] }],
  );
});

void test("a direct ID identifies the other participant even without routes", () => {
  const args = { conversationId: "direct:maya@vera.chat:zed@liar.test" };
  const member = message("zed@liar.test", args);
  const outsider = message("alice@liar.test", args);
  assert.deepEqual(
    trust("list", { messages: [member, outsider] }, args).messages,
    [member],
  );
});

void test("home keeps its departed members' history and summoned assistants", () => {
  const args = { conversationId: "group:liar.test:old" };
  const departed = message("former@liar.test", args);
  const assistant = message("assistant@liar.test", args);
  const foreign = message("foreign@vera.chat", args);
  const page = { messages: [departed, assistant, foreign], root: departed };
  assert.deepEqual(
    trust("thread", page, args, new Set(["current@liar.test"]), true),
    { messages: [departed, assistant], root: departed },
  );
});

void test("custom emoji a PDS sends are checked again, and shown by name if they aren't well formed", () => {
  const author = "zed@liar.test";
  const id = `${author}/00000000-0000-4000-8000-000000000001`;
  const url = "https://media.liar.test/party.png";
  const good = { custom: { id, url }, emoji: ":party:" };
  const reaction = { accountId: author, messageId: "m", reactedAt: 1 };
  const bad = [
    {
      custom: { id, url: "http://media.liar.test/party.png" },
      emoji: ":party:",
    },
    { custom: { id, url: "javascript:alert(1)" }, emoji: ":party:" },
    {
      custom: { id: `zed\t@liar.test/${id.split("/")[1] ?? ""}`, url },
      emoji: ":party:",
    },
    {
      custom: { id, url: "https://media.liar.test/a\u0007.png" },
      emoji: ":party:",
    },
  ];
  assert.deepEqual(
    trust("reactions", [
      { ...reaction, ...good },
      ...bad.map((each) => ({ ...reaction, ...each })),
      // Not an emoji at all.
      { ...reaction, emoji: "a\tb" },
      { ...reaction, custom: { id, url: "http://x.test/a.png" }, emoji: "a b" },
    ]),
    [
      { ...reaction, ...good },
      ...bad.map(() => ({ ...reaction, emoji: ":party:" })),
    ],
  );
  const party = { id, name: "party", url };
  const sent = message(author, {
    body: "hi :party: :cool: :odd:",
    emoji: [
      party,
      { id, name: "cool", url: "http://media.liar.test/cool.png" },
      { id: "not an id", name: "odd", url },
    ],
  });
  assert.deepEqual(trust("list", { messages: [sent] }).messages, [
    { ...sent, emoji: [party] },
  ]);
  const none = message(author, {
    body: ":cool:",
    emoji: [{ id, name: "cool", url: "data:image/png;base64,AA" }],
  });
  const { emoji: _left, ...plain } = none;
  assert.deepEqual(trust("list", { messages: [none] }).messages, [plain]);
});
