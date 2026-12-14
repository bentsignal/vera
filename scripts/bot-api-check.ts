// Checks the bot API (docs/bot-api.md) end to end against this
// worktree's backend: makes a bot, has its owner message it through the
// PDS router as the app would, reads that with a long poll, answers it,
// and checks who is refused. Run it on an isolated dev backend
// (scripts/backend.sh isolate), never production: it makes accounts.
//
//   node --experimental-strip-types scripts/bot-api-check.ts
//
// People act through `npx convex run pds:dispatchMutation --identity`,
// which only a deployment's admin can do.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const BACKEND = path.join(ROOT, "services/backend");
const VERSION = "0.1.0";

function envValue(name: string) {
  const file = readFileSync(path.join(BACKEND, ".env.local"), "utf8");
  return new RegExp(`^${name}=(.*)$`, "m").exec(file)?.[1]?.trim();
}

function convex(args: readonly string[]) {
  return execFileSync("npx", ["convex", "run", ...args], {
    cwd: BACKEND,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function convexJson(fn: string, args: unknown): unknown {
  return JSON.parse(convex([fn, JSON.stringify(args)]));
}

/** Runs a Messages write as `account`, as the app would; the error's code, if refused. */
function asPerson(account: string, type: string, args: unknown) {
  try {
    convex([
      "pds:dispatchMutation",
      JSON.stringify({
        lastChanged: VERSION,
        operation: { args, type },
        plugin: "messages",
        version: VERSION,
      }),
      "--identity",
      JSON.stringify({
        accountId: account,
        issuer: "vera-dev",
        name: account.split("@")[0],
        subject: account,
        tokenIdentifier: `vera-dev|${account}`,
      }),
      "--typecheck",
      "disable",
      "--codegen",
      "disable",
    ]);
    return null;
  } catch (error) {
    const output = String(Reflect.get(Object(error), "stderr") ?? error);
    return /"code":"([A-Z_]+)"/.exec(output)?.[1] ?? output;
  }
}

function listAs(account: string, conversationId: string) {
  const output = convex([
    "pds:dispatchQuery",
    JSON.stringify({
      lastChanged: VERSION,
      operation: { args: { conversationId }, type: "list" },
      plugin: "messages",
      version: VERSION,
    }),
    "--identity",
    JSON.stringify({
      accountId: account,
      issuer: "vera-dev",
      subject: account,
      tokenIdentifier: `vera-dev|${account}|${crypto.randomUUID()}`,
    }),
    "--typecheck",
    "disable",
    "--codegen",
    "disable",
  ]);
  const value = Reflect.get(JSON.parse(output) as object, "value") as {
    messages: { authorId: string; body: string; messageId: string }[];
  };
  return value.messages;
}

const site = envValue("CONVEX_SITE_URL");
const domain = execFileSync(
  "npx",
  ["convex", "env", "get", "FEDERATION_DOMAIN"],
  {
    cwd: BACKEND,
    encoding: "utf8",
  },
).trim();
if (site === undefined || !domain.includes(".dev.")) {
  throw new Error(
    "Run this against a dev backend (services/backend/.env.local)",
  );
}
const base = `${site}/bots/v1`;

async function api(
  token: string,
  method: "GET" | "POST",
  route: string,
  body?: unknown,
) {
  const response = await fetch(`${base}${route}`, {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    method,
  });
  return {
    body: (await response.json()) as Record<string, unknown>,
    status: response.status,
  };
}

const run = crypto.randomUUID().slice(0, 6);
const owner = `bot_owner_${run}@${domain}`;
const stranger = `stranger_${run}@${domain}`;
const { address, token } = convexJson("ownedBots:createFor", {
  displayName: "Check",
  owner,
  username: `check_${run}_bot`,
}) as { address: string; token: string };
console.log(`made ${address}, owned by ${owner}`);

const me = await api(token, "GET", "/me");
assert.equal(me.status, 200);
assert.equal(me.body.owner, owner);
assert.equal(me.body.cursor, 0);

// The owner writes while the bot's program waits for updates.
const conversationId = `direct:${[address, owner].sort().join(":")}`;
const started = Date.now();
const waiting = api(token, "GET", "/updates?after=0&wait=20");
await new Promise((resolve) => setTimeout(resolve, 1000));
assert.equal(asPerson(owner, "openDirect", { accountId: address }), null);
assert.equal(
  asPerson(owner, "send", {
    attachments: [],
    body: "Is the build done?",
    conversationId,
    messageId: crypto.randomUUID(),
  }),
  null,
);
const updates = await waiting;
assert.equal(updates.status, 200);
const [update] = updates.body.updates as {
  id: number;
  message: { body: string; conversationId: string; from: string };
}[];
assert.equal(update?.message.body, "Is the build done?");
assert.equal(update.message.from, owner);
assert.equal(update.message.conversationId, conversationId);
assert.equal(updates.body.cursor, update.id);
console.log(
  `long poll got the owner's message ${Date.now() - started} ms after it began (the send itself starts the Convex CLI)`,
);

// Nothing new after the cursor: an empty answer once `wait` is up.
const idle = await api(token, "GET", `/updates?after=${update.id}&wait=1`);
assert.deepEqual(idle.body.updates, []);

// The bot answers in the conversation; a retry sends nothing new.
const messageId = crypto.randomUUID();
const reply = await api(token, "POST", "/messages", {
  body: "Yes: 3 tests failed.",
  conversationId,
  messageId,
});
assert.equal(reply.status, 200, JSON.stringify(reply.body));
const retry = await api(token, "POST", "/messages", {
  body: "Yes: 3 tests failed.",
  conversationId,
  messageId,
});
assert.equal(retry.body.sentAt, reply.body.sentAt);
const seen = listAs(owner, conversationId);
assert.equal(
  seen.filter((message) => message.messageId === messageId).length,
  1,
);
assert.equal(seen.at(-1)?.authorId, address);
console.log("the bot's answer reached its owner, once");

assert.equal(
  (await api(token, "POST", "/typing", { conversationId, typing: true }))
    .status,
  200,
);

// Who is refused.
assert.equal(
  asPerson(stranger, "openDirect", { accountId: address }),
  "BOT_NOT_ALLOWED",
);
assert.equal(
  asPerson(owner, "createGroup", { members: [address, stranger] }),
  "BOT_DIRECT_ONLY",
);
const toStranger = await api(token, "POST", "/messages", {
  body: "hi",
  to: stranger,
});
assert.equal(toStranger.status, 403);
assert.equal(
  (await api(token, "POST", "/messages", { body: "", to: owner })).status,
  400,
);
assert.equal((await api("vbot_wrong", "GET", "/me")).status, 401);
console.log("strangers, groups and bad requests are refused");

// Allowed accounts can talk to it, and it to them.
convex([
  "ownedBots:allowFor",
  JSON.stringify({ accountId: stranger, allowed: true, bot: address }),
]);
assert.equal(asPerson(stranger, "openDirect", { accountId: address }), null);
assert.equal(
  (await api(token, "POST", "/messages", { body: "hello", to: stranger }))
    .status,
  200,
);
console.log(
  "an allowed account can message the bot, and the bot can message it",
);

// A revoked token stops working at once.
convex(["ownedBots:revokeTokenFor", JSON.stringify({ bot: address })]);
assert.equal((await api(token, "GET", "/me")).status, 401);
console.log("a revoked token is refused\nbot API check passed");
