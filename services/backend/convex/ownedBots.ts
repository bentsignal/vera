import {
  formatAddress,
  isReservedUsername,
  parseAddress,
} from "@decentralized-convex/address";
import { DECENTRALIZED_CONVEX_VERSION } from "@decentralized-convex/core";
import { ConvexError, v } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import type { ActionCtx, MutationCtx, QueryCtx } from "./_generated/server";
import {
  botDisplayName,
  botUsernameProblem,
  contactsOf,
  domainOf,
  hashBotToken,
  MAX_ALLOWED,
  MAX_BOTS_PER_OWNER,
  newBotToken,
} from "../bot-rules";
import { components, internal } from "./_generated/api";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { createAuth, RESERVED_USERNAMES } from "./auth";
import { ownedBotIdentity } from "./botApi";
import { ownedBot } from "./botGate";
import { requireEnvironment } from "./lib";
import { botAccess } from "./schema";

// Bot accounts people make for their own programs (docs/bot-api.md): an
// account with a profile and the Bot label, no passkey, and a token its
// program uses with the bot API (botHttp.ts). Its owner makes it in the
// app (Settings › Bots), replaces or revokes its token, and chooses who
// may message it. Operators can do the same for any owner on a dev PDS
// with the `*For` functions below.

function fail(code: string): never {
  throw new ConvexError({ code });
}

/** The signed-in person: an account of this PDS. */
async function ownerOf(ctx: QueryCtx | ActionCtx) {
  const identity = await ctx.auth.getUserIdentity();
  const accountId =
    typeof identity?.accountId === "string"
      ? identity.accountId.toLowerCase()
      : null;
  if (
    accountId === null ||
    domainOf(accountId) !==
      requireEnvironment("FEDERATION_DOMAIN").toLowerCase()
  ) {
    fail("AUTHENTICATED_ACCOUNT_REQUIRED");
  }
  return accountId;
}

/** `bot`, when `owner` owns it. */
async function ownersBot(ctx: QueryCtx, owner: string, address: string) {
  const bot = await ownedBot(ctx, address.trim().toLowerCase());
  if (bot?.owner !== owner) fail("BOT_NOT_FOUND");
  return bot;
}

function summary(bot: Doc<"ownedBots">) {
  return {
    access: bot.access,
    address: bot.address,
    allowed: bot.allowed,
    displayName: bot.displayName,
    hasToken: bot.tokenHash !== undefined,
    tokenIssuedAt: bot.tokenIssuedAt ?? null,
  };
}

/** The signed-in person's bots, oldest first. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const owner = await ownerOf(ctx);
    const bots = await ctx.db
      .query("ownedBots")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .collect();
    return bots.map(summary);
  },
});

/**
 * Makes a bot owned by the signed-in person, and returns its address and
 * token. The token is shown this once: the PDS keeps only its hash.
 */
export const create = action({
  args: { displayName: v.string(), username: v.string() },
  handler: async (ctx, args) => createBot(ctx, await ownerOf(ctx), args),
});

/** Operator: `npx convex run ownedBots:createFor '{"owner":…,"username":…,"displayName":…}'`. */
export const createFor = internalAction({
  args: { displayName: v.string(), owner: v.string(), username: v.string() },
  handler: (ctx, { owner, ...args }) =>
    createBot(ctx, owner.trim().toLowerCase(), args),
});

async function createBot(
  ctx: ActionCtx,
  owner: string,
  args: { displayName: string; username: string },
) {
  const username = args.username.trim().toLowerCase();
  const problem = botUsernameProblem(username);
  if (problem !== null) fail(problem);
  const displayName = botDisplayName(args.displayName);
  if (displayName === null) fail("INVALID_DISPLAY_NAME");
  let address: string;
  try {
    address = formatAddress(
      parseAddress(`${username}@${requireEnvironment("FEDERATION_DOMAIN")}`),
    );
  } catch {
    fail("INVALID_USERNAME");
  }
  if (isReservedUsername(username, RESERVED_USERNAMES)) fail("USERNAME_TAKEN");
  const count = await ctx.runQuery(internal.ownedBots.countOwned, { owner });
  if (count >= MAX_BOTS_PER_OWNER) fail("BOT_LIMIT");
  // The bot is an account like anyone's, without a passkey, so nobody
  // can sign up with its name or sign in as it.
  const { internalAdapter } = await createAuth(ctx).$context;
  if ((await internalAdapter.findUserByEmail(address)) !== null) {
    fail("USERNAME_TAKEN");
  }
  // Recorded first, so Vera's welcome to new accounts (vera.ts) skips it.
  const token = newBotToken();
  await ctx.runMutation(internal.ownedBots.insert, {
    address,
    displayName,
    owner,
    tokenHash: await hashBotToken(token),
  });
  await internalAdapter.createUser({
    email: address,
    emailVerified: false,
    name: username,
  });
  return { address, token };
}

/** Whether an address is a bot someone owns. */
export const isOwnedBot = internalQuery({
  args: { address: v.string() },
  handler: async (ctx, { address }) =>
    (await ownedBot(ctx, address.toLowerCase())) !== null,
});

export const countOwned = internalQuery({
  args: { owner: v.string() },
  handler: async (ctx, { owner }) =>
    (
      await ctx.db
        .query("ownedBots")
        .withIndex("by_owner", (q) => q.eq("owner", owner))
        .collect()
    ).length,
});

const request = {
  lastChanged: DECENTRALIZED_CONVEX_VERSION,
  version: DECENTRALIZED_CONVEX_VERSION,
} as const;

/** Records a new bot, and gives it its profile and the Bot label. */
export const insert = internalMutation({
  args: {
    address: v.string(),
    displayName: v.string(),
    owner: v.string(),
    tokenHash: v.string(),
  },
  handler: async (ctx, args) => {
    if ((await ownedBot(ctx, args.address)) !== null) fail("USERNAME_TAKEN");
    await ctx.db.insert("ownedBots", {
      access: "allowed",
      address: args.address,
      allowed: [],
      displayName: args.displayName,
      lastUpdate: 0,
      owner: args.owner,
      tokenHash: args.tokenHash,
      tokenIssuedAt: Date.now(),
    });
    await ctx.runMutation(components.accounts.dispatcher.dispatchMutation, {
      ...request,
      identity: ownedBotIdentity(args),
      operation: {
        args: { avatarUrl: null, displayName: args.displayName },
        type: "upsertMyProfile",
      },
    });
    await ctx.runMutation(components.accounts.affiliations.setBot, {
      accountId: args.address,
      bot: true,
    });
  },
});

/**
 * Gives a bot a new token and returns it; the old one stops working at
 * once. Shown this once, like the first.
 */
export const newToken = action({
  args: { bot: v.string() },
  handler: async (ctx, { bot }) =>
    issueToken(ctx, { bot, owner: await ownerOf(ctx) }),
});

/** Operator: `npx convex run ownedBots:newTokenFor '{"bot":…}'`. */
export const newTokenFor = internalAction({
  args: { bot: v.string() },
  handler: (ctx, { bot }) => issueToken(ctx, { bot, owner: null }),
});

async function issueToken(
  ctx: ActionCtx,
  { bot, owner }: { bot: string; owner: string | null },
) {
  const token = newBotToken();
  await ctx.runMutation(internal.ownedBots.replaceToken, {
    bot,
    owner,
    tokenHash: await hashBotToken(token),
  });
  return { token };
}

export const replaceToken = internalMutation({
  args: {
    bot: v.string(),
    owner: v.union(v.null(), v.string()),
    tokenHash: v.string(),
  },
  handler: async (ctx, { bot, owner, tokenHash }) => {
    const row = await botFor(ctx, owner, bot);
    await ctx.db.patch(row._id, { tokenHash, tokenIssuedAt: Date.now() });
  },
});

/** The bot, owned by `owner` (or by anyone, for an operator's `null`). */
async function botFor(ctx: MutationCtx, owner: string | null, bot: string) {
  if (owner !== null) return ownersBot(ctx, owner, bot);
  const row = await ownedBot(ctx, bot.trim().toLowerCase());
  if (row === null) fail("BOT_NOT_FOUND");
  return row;
}

/** Stops the bot's token working, until its owner makes a new one. */
export const revokeToken = mutation({
  args: { bot: v.string() },
  handler: async (ctx, { bot }) =>
    revoke(ctx, await botFor(ctx, await ownerOf(ctx), bot)),
});

/** Operator: `npx convex run ownedBots:revokeTokenFor '{"bot":…}'`. */
export const revokeTokenFor = internalMutation({
  args: { bot: v.string() },
  handler: async (ctx, { bot }) => revoke(ctx, await botFor(ctx, null, bot)),
});

async function revoke(ctx: MutationCtx, bot: Doc<"ownedBots">) {
  await ctx.db.patch(bot._id, {
    tokenHash: undefined,
    tokenIssuedAt: undefined,
  });
}

/** Who besides its owner and allowed accounts may message the bot. */
export const setAccess = mutation({
  args: { access: botAccess, bot: v.string() },
  handler: async (ctx, { access, bot }) => {
    const row = await botFor(ctx, await ownerOf(ctx), bot);
    await ctx.db.patch(row._id, { access });
  },
});

/** Lets an account of this PDS message the bot, and the bot message it. */
export const allow = mutation({
  args: { accountId: v.string(), bot: v.string() },
  handler: async (ctx, { accountId, bot }) =>
    setAllowed(
      ctx,
      await botFor(ctx, await ownerOf(ctx), bot),
      accountId,
      true,
    ),
});

export const disallow = mutation({
  args: { accountId: v.string(), bot: v.string() },
  handler: async (ctx, { accountId, bot }) =>
    setAllowed(
      ctx,
      await botFor(ctx, await ownerOf(ctx), bot),
      accountId,
      false,
    ),
});

/** Operator: `npx convex run ownedBots:allowFor '{"bot":…,"accountId":…}'`. */
export const allowFor = internalMutation({
  args: { accountId: v.string(), allowed: v.boolean(), bot: v.string() },
  handler: async (ctx, { accountId, allowed, bot }) =>
    setAllowed(ctx, await botFor(ctx, null, bot), accountId, allowed),
});

async function setAllowed(
  ctx: MutationCtx,
  bot: Doc<"ownedBots">,
  accountId: string,
  allowed: boolean,
) {
  let address: string;
  try {
    address = formatAddress(parseAddress(accountId.trim()));
  } catch {
    fail("INVALID_ADDRESS");
  }
  if (domainOf(address) !== domainOf(bot.address) || address === bot.address) {
    fail("INVALID_ADDRESS");
  }
  if (address === bot.owner) return;
  const others = bot.allowed.filter((account) => account !== address);
  const next = allowed ? [...others, address] : others;
  if (next.length > MAX_ALLOWED) fail("ALLOWED_LIMIT");
  await ctx.db.patch(bot._id, { allowed: next });
}

/** Operator: every owned bot, with its owner and who it allows. */
export const list = internalQuery({
  args: {},
  handler: async (ctx) => {
    const bots = await ctx.db.query("ownedBots").collect();
    return bots.map((bot) => ({
      ...summary(bot),
      contacts: contactsOf(bot),
      owner: bot.owner,
    }));
  },
});
