import type { messagesProtocol } from "@decentralized-convex/messages";
import type { PdsRouterMutationRequest } from "@decentralized-convex/server";
import { ConvexError } from "convex/values";

// Every shared write uses the same allowance, including a change to an
// existing conversation or invitation. Routine device, read and typing
// updates stay on the account's home server and cost no sends. Requiring
// a choice for each mutation keeps new writes from silently opting out.
const messageWrites: Readonly<Record<string, "home" | "shared">> = {
  acceptSpaceInvite: "shared",
  addCustomEmoji: "shared",
  addGroupMembers: "shared",
  addSpaceMembers: "shared",
  clearBadge: "home",
  createChannel: "shared",
  createGroup: "shared",
  createSpace: "shared",
  createSpaceInviteLink: "shared",
  createSpaceRole: "shared",
  declineSpaceInvite: "shared",
  deleteChannel: "shared",
  deleteMessage: "shared",
  deleteSpaceRole: "shared",
  editMessage: "shared",
  inviteToSpace: "shared",
  joinSpaceWithLink: "shared",
  leaveConversation: "shared",
  markActivitySeen: "home",
  markRead: "home",
  markThreadRead: "home",
  markThreadUnread: "home",
  markUnread: "home",
  moveChannel: "shared",
  openDirect: "shared",
  orderPins: "shared",
  orderPinsForEveryone: "shared",
  pinChannel: "shared",
  pinChannelForEveryone: "shared",
  prefetchLinkPreviews: "home",
  react: "shared",
  registerPushToken: "home",
  removeCustomEmoji: "shared",
  removeSpaceMember: "shared",
  renameChannel: "shared",
  renameGroup: "shared",
  renameSpace: "shared",
  revokeSpaceInviteLink: "shared",
  send: "shared",
  setAlerts: "home",
  setEveryonePermissions: "shared",
  setMuted: "home",
  setNotificationSettings: "home",
  setOwnerOnlyAdmin: "shared",
  setQuickReactions: "home",
  setPinned: "home",
  setReading: "home",
  setShowInInbox: "home",
  setSpaceAlerts: "home",
  setSpaceInviteLinkExpiry: "shared",
  setSpaceMemberRole: "shared",
  setSpaceMuted: "home",
  setThreadFollowed: "home",
  setTyping: "home",
  unregisterPushToken: "home",
  updateChannel: "shared",
  updateSpace: "shared",
  updateSpaceRole: "shared",
} satisfies Record<keyof typeof messagesProtocol.mutations, "home" | "shared">;

function homeWrite(operation: unknown) {
  if (
    typeof operation !== "object" ||
    operation === null ||
    !("type" in operation)
  )
    return false;
  return (
    typeof operation.type === "string" &&
    messageWrites[operation.type] === "home"
  );
}

/** The account and optional visitor domain to charge, before dispatch. */
export function sendAllowance({
  identity,
  operation,
  plugin,
}: PdsRouterMutationRequest) {
  if (identity === null) return null;
  if (
    plugin === "accounts" ||
    (plugin === "messages" && homeWrite(operation))
  ) {
    if (identity.home !== undefined) {
      throw new ConvexError({ code: "LOCAL_ACCOUNT_REQUIRED" });
    }
    return null;
  }
  // Match requireAccountId in Messages, including email-only identities.
  const address = identity.accountId ?? identity.email;
  if (plugin !== "messages" || address === undefined) return null;
  return { accountId: sendKey(address), domain: identity.home };
}

// How fast one person can send messages (convex/sendLimits.ts), as plain
// functions so they can be tested without Convex.
//
// A token bucket per account: 30 messages at once, refilling one every 2
// seconds (30 a minute). Someone sending one-word messages as fast as they
// can type them stays well inside it; a script sending more than one a
// second runs it dry in under a minute.

// On top of that, a ceiling for each other server whose accounts sign in
// here as visitors: 300 messages at once, refilling one every 200 ms (300 a
// minute, ten accounts' worth). Visitors' messages are normally stored on
// their own server, so an honest one never comes near it; it stops a server
// that makes accounts by the thousand from multiplying the limit above.

/** Messages someone can send at once. */
export const SEND_BURST = 30;
/** How long one message takes to come back. */
export const SEND_REFILL_MS = 2000;

/** Messages all the visitors from one other server can send at once. */
export const DOMAIN_SEND_BURST = 300;
/** How long one of them takes to come back. */
export const DOMAIN_SEND_REFILL_MS = 200;

export interface SendBucket {
  accountId: string;
  tokens: number;
  updatedAt: number;
}

/** The account's bucket now, refilled since it was last used. */
export function currentSends(
  bucket: SendBucket | null,
  accountId: string,
  now: number,
): SendBucket {
  if (bucket === null) return { accountId, tokens: SEND_BURST, updatedAt: now };
  return {
    accountId,
    tokens: Math.min(
      SEND_BURST,
      bucket.tokens + Math.max(0, now - bucket.updatedAt) / SEND_REFILL_MS,
    ),
    updatedAt: now,
  };
}

/**
 * Takes one message from the bucket: the bucket after, or a refusal with
 * how long until one is back. A refusal takes nothing.
 */
export function takeSend(bucket: SendBucket) {
  if (bucket.tokens >= 1) {
    return {
      bucket: { ...bucket, tokens: bucket.tokens - 1 },
      ok: true as const,
    };
  }
  return {
    ok: false as const,
    retryAfterMs: Math.ceil((1 - bucket.tokens) * SEND_REFILL_MS),
  };
}

/** A server's bucket now, refilled since it was last used. */
export function currentDomainSends(
  bucket: Omit<SendBucket, "accountId"> | null,
  now: number,
) {
  if (bucket === null) return { tokens: DOMAIN_SEND_BURST, updatedAt: now };
  return {
    tokens: Math.min(
      DOMAIN_SEND_BURST,
      bucket.tokens +
        Math.max(0, now - bucket.updatedAt) / DOMAIN_SEND_REFILL_MS,
    ),
    updatedAt: now,
  };
}

/** `takeSend` for a server's bucket. */
export function takeDomainSend(bucket: { tokens: number; updatedAt: number }) {
  if (bucket.tokens >= 1) {
    return {
      bucket: { ...bucket, tokens: bucket.tokens - 1 },
      ok: true as const,
    };
  }
  return {
    ok: false as const,
    retryAfterMs: Math.ceil((1 - bucket.tokens) * DOMAIN_SEND_REFILL_MS),
  };
}

/**
 * The key a person's allowance is kept under: their address as the
 * messages plugin reads it (trimmed, lowercase), so writing it differently
 * doesn't give them a fresh one.
 */
export function sendKey(accountId: string) {
  return accountId.trim().toLowerCase();
}
