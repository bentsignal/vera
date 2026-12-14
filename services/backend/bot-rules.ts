// Bot accounts people make and run with their own programs
// (docs/bot-api.md), as plain functions so they can be tested without
// Convex. The PDS router's hooks import this module, so it imports nothing.

/** Who may message a bot besides its owner and the accounts it allows. */
export type BotAccess = "anyone" | "allowed";

export interface BotRules {
  readonly access: BotAccess;
  readonly address: string;
  readonly allowed: readonly string[];
  readonly owner: string;
}

/** How many bots one person can own. */
export const MAX_BOTS_PER_OWNER = 5;
/** How many accounts a bot can allow besides its owner. */
export const MAX_ALLOWED = 50;
/** How long a bot's updates are kept. */
export const UPDATE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
/** The most updates one response holds. */
export const MAX_UPDATES = 100;
/** The longest an updates request waits, in seconds. */
export const MAX_WAIT_SECONDS = 25;
/** The longest message a bot can send (the Messages plugin's limit). */
export const MAX_BODY_LENGTH = 4000;

const TOKEN_PREFIX = "vbot_";

/** The owner and the accounts the owner allows: whom the bot may always message. */
export function contactsOf(bot: BotRules) {
  return [bot.owner, ...bot.allowed.filter((account) => account !== bot.owner)];
}

/** Whether `sender`, an account of the bot's own PDS, may message the bot. */
export function mayMessageBot(bot: BotRules, sender: string) {
  return bot.access === "anyone" || contactsOf(bot).includes(sender);
}

/** Whether the bot may open a conversation with `account` and write first. */
export function mayBotStart(bot: BotRules, account: string) {
  return contactsOf(bot).includes(account);
}

/**
 * Why a username can't be a bot's, or null when it can. Bots' usernames end
 * in "bot", so a bot never takes a name that reads as a person's; the
 * server also checks the address format and reserved names.
 */
export function botUsernameProblem(username: string) {
  if (!/^[a-z0-9_]{3,32}$/.test(username)) return "INVALID_USERNAME";
  if (!username.endsWith("bot")) return "BOT_USERNAME_SUFFIX";
  return null;
}

/** A display name, trimmed, or null when it's empty or too long. */
export function botDisplayName(name: string) {
  const trimmed = name.trim();
  return trimmed.length === 0 || trimmed.length > 80 ? null : trimmed;
}

/** A new token: 32 random bytes, base64url, after a recognizable prefix. */
export function newBotToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const base64 = btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return `${TOKEN_PREFIX}${base64}`;
}

/** The SHA-256 of a token, hex: all the server keeps of it. */
export async function hashBotToken(token: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** The token from an `Authorization: Bearer` header, or null. */
export function bearerToken(header: string | null) {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header ?? "");
  const token = match?.[1];
  return token?.startsWith(TOKEN_PREFIX) === true && token.length < 200
    ? token
    : null;
}

/** A direct conversation's two members, or none for any other kind. */
export function directMembers(conversationId: string) {
  if (!conversationId.startsWith("direct:")) return [];
  const members = conversationId.slice("direct:".length).split(":");
  return members.length === 2 ? members : [];
}

/** The other member of a direct conversation with `self`, or null. */
export function otherMember(conversationId: string, self: string) {
  const members = directMembers(conversationId);
  if (!members.includes(self)) return null;
  return members.find((member) => member !== self) ?? null;
}

/** The domain of an address. */
export function domainOf(address: string) {
  return address.slice(address.lastIndexOf("@") + 1);
}

/** `after` and `wait` from an updates request, within their limits. */
export function updatesParams(params: URLSearchParams) {
  const after = Number(params.get("after") ?? "0");
  const wait = Number(params.get("wait") ?? String(MAX_WAIT_SECONDS));
  if (!Number.isSafeInteger(after) || after < 0) return null;
  if (!Number.isFinite(wait) || wait < 0) return null;
  return { after, waitMs: Math.min(wait, MAX_WAIT_SECONDS) * 1000 };
}

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface BotSend {
  body: string;
  conversationId?: string;
  messageId?: string;
  threadId?: string;
  to?: string;
}

/** A field of an unknown value, or undefined. */
function fieldOf(value: unknown, name: string): unknown {
  return typeof value === "object" && value !== null
    ? Reflect.get(value, name)
    : undefined;
}

/** A non-empty string, undefined when absent, or null when it's anything else. */
function optionalString(value: unknown) {
  if (value === undefined) return undefined;
  return typeof value === "string" && value !== "" ? value : null;
}

/** The body, trimmed, or null when it's empty, too long, or not text. */
function sendBody(value: unknown) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length === 0 || text.length > MAX_BODY_LENGTH ? null : text;
}

/** A send request's fields, checked, or null when it's malformed. */
export function parseBotSend(value: unknown): BotSend | null {
  const body = sendBody(fieldOf(value, "body"));
  const conversationId = optionalString(fieldOf(value, "conversationId"));
  const messageId = optionalString(fieldOf(value, "messageId"));
  const threadId = optionalString(fieldOf(value, "threadId"));
  const to = optionalString(fieldOf(value, "to"));
  const fields = [conversationId, messageId, threadId, to];
  if (body === null || fields.includes(null)) return null;
  // Exactly one of `to` and `conversationId`.
  if ((to === undefined) === (conversationId === undefined)) return null;
  if (messageId != null && !UUID.test(messageId)) return null;
  return {
    body,
    ...(conversationId != null && { conversationId }),
    ...(messageId != null && { messageId: messageId.toLowerCase() }),
    ...(threadId != null && { threadId }),
    ...(to != null && { to: to.trim().toLowerCase() }),
  };
}

/** The HTTP status for each error code the bot API answers with. */
export const BOT_ERROR_STATUS = {
  CONVERSATION_NOT_FOUND: 404,
  INTERNAL: 500,
  INVALID_REQUEST: 400,
  NOT_ALLOWED: 403,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  TOKEN_INVALID: 401,
} as const;

export type BotErrorCode = keyof typeof BOT_ERROR_STATUS;

/**
 * The bot API's code for an error the Messages plugin or the send limit
 * raised (a ConvexError's `code`).
 */
export function botErrorCode(code: unknown): BotErrorCode {
  switch (code) {
    case "CONVERSATION_NOT_FOUND":
    case "MESSAGE_NOT_FOUND":
      return "CONVERSATION_NOT_FOUND";
    case "RATE_LIMITED":
      return "RATE_LIMITED";
    case "EMPTY_MESSAGE":
    case "INVALID_ADDRESS":
    case "INVALID_MESSAGE_BODY":
    case "INVALID_MESSAGE_ID":
      return "INVALID_REQUEST";
    case "NOT_ALLOWED":
    case "BOT_NOT_ALLOWED":
      return "NOT_ALLOWED";
    default:
      return "INTERNAL";
  }
}
