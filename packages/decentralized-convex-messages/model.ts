import { isAddress } from "@decentralized-convex/address";
import { ConvexError } from "convex/values";

import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx, QueryCtx } from "./_generated/server.js";
import type { CreatedKind } from "./naming.ts";
import type { AlertLevel, Conversation, Message } from "./protocol.ts";
import type { SpaceReads } from "./spaceReads.ts";
import { chosenAlerts } from "./alertChoice.ts";
import { changedAtOf } from "./changes.ts";
import { hasUnread, latestMessage, unreadCount } from "./chatMessages.ts";
import { createdId, isCreatedId } from "./naming.ts";
import { readPosition } from "./readStates.ts";
import {
  getSpace,
  getSpaceMember,
  spaceMemberAddresses,
  spaceOf,
} from "./spaceReads.ts";

export { getSpace, getSpaceMember };

const MAX_NAME_LENGTH = 80;

export function fail(code: string): never {
  throw new ConvexError({ code });
}

/**
 * Whether an account is one the host answers people with, which anyone
 * can @mention into a conversation they're in (assistants.ts).
 */
export async function isAssistant(ctx: QueryCtx, accountId: string) {
  const row = await ctx.db
    .query("assistants")
    .withIndex("by_account", (index) => index.eq("accountId", accountId))
    .unique();
  return row !== null;
}

/** The caller's address, which must be in the protocol's format. */
export function requireAccountId(
  identity: null | { accountId?: string; email?: string },
) {
  const accountId = (identity?.accountId ?? identity?.email)
    ?.trim()
    .toLowerCase();
  if (accountId === undefined || !isAddress(accountId)) {
    fail("AUTHENTICATED_ACCOUNT_REQUIRED");
  }
  return accountId;
}

/**
 * Whether the caller is a visitor: an account of another PDS signed in
 * here (the PDS router sets `home` to its domain). The PDS doesn't do work
 * on a visitor's behalf that their own server does for them, such as
 * fetching link previews.
 */
export function isVisitor(identity: null | { home?: string }) {
  return identity?.home !== undefined;
}

export function normalizeAddress(value: string) {
  const address = value.trim().toLowerCase();
  if (!isAddress(address)) fail("INVALID_ADDRESS");
  return address;
}

/** Normalizes, de-duplicates, and drops the caller from a member list. */
export function normalizeMembers(values: readonly string[], self: string) {
  return [...new Set(values.map(normalizeAddress))].filter(
    (address) => address !== self,
  );
}

export function normalizeName(value: string) {
  const name = value.trim();
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) fail("INVALID_NAME");
  return name;
}

/**
 * The ID for a new group, space, or channel: the one the app proposed, or a
 * fresh one. A proposed ID must name the creator's home domain, like the
 * ones made here.
 */
export function newId(kind: CreatedKind, accountId: string, proposed?: string) {
  if (proposed === undefined) {
    return createdId(kind, accountId, crypto.randomUUID());
  }
  if (!isCreatedId(proposed, kind, accountId)) fail("INVALID_ID");
  return proposed;
}

/**
 * Whether a create with this ID already happened: true when it's the same
 * creator retrying (`isSame` checks it's the same kind of thing), so the
 * create returns what exists. Any other use of the ID fails.
 */
export function isRetriedCreate<Existing extends { createdBy: string }>(
  existing: Existing | null,
  self: string,
  isSame: (existing: Existing) => boolean,
) {
  if (existing === null) return false;
  if (existing.createdBy !== self || !isSame(existing)) fail("ID_TAKEN");
  return true;
}

/** Normalizes an optional name; blank means none. */
export function optionalName(value: string | undefined) {
  return value === undefined || value.trim().length === 0
    ? undefined
    : normalizeName(value);
}

export function getConversation(ctx: QueryCtx, conversationId: string) {
  return ctx.db
    .query("conversations")
    .withIndex("by_conversation", (index) =>
      index.eq("conversationId", conversationId),
    )
    .unique();
}

export function getMember(
  ctx: QueryCtx,
  conversationId: string,
  accountId: string,
) {
  return ctx.db
    .query("members")
    .withIndex("by_conversation_account", (index) =>
      index.eq("conversationId", conversationId).eq("accountId", accountId),
    )
    .unique();
}

export interface ConversationAccess {
  /** The caller's own choice of alerts for it, if they made one. */
  readonly alerts: AlertLevel | undefined;
  /** When alerts were last turned back on (0: never muted). */
  readonly alertsSince: number;
  readonly conversation: Doc<"conversations">;
  /**
   * How far the caller had read before `readStates`, which `readPosition`
   * falls back to. Not read there here, so most queries don't depend on
   * the caller's read state.
   */
  readonly readBefore: number;
  readonly member: Doc<"members"> | null;
  /** A channel's: the caller's choice for its whole space, if any. */
  readonly spaceAlerts: AlertLevel | undefined;
}

/**
 * Returns the caller's access to a conversation, or null when the
 * conversation does not exist or the caller is not a member. Channel access
 * comes from space membership.
 */
export async function findAccess(
  ctx: QueryCtx,
  conversationId: string,
  accountId: string,
  spaces?: SpaceReads,
): Promise<ConversationAccess | null> {
  const [conversation, member] = await Promise.all([
    getConversation(ctx, conversationId),
    getMember(ctx, conversationId, accountId),
  ]);
  if (conversation === null) return null;
  if (conversation.kind !== "channel") {
    return member === null
      ? null
      : {
          alerts: chosenAlerts(member),
          alertsSince: member.alertsSince ?? 0,
          conversation,
          member,
          readBefore: member.lastReadAt,
          spaceAlerts: undefined,
        };
  }
  return channelAccess(ctx, conversation, member, accountId, spaces);
}

/** A channel's access comes from membership of its space. */
async function channelAccess(
  ctx: QueryCtx,
  conversation: Doc<"conversations">,
  member: Doc<"members"> | null,
  accountId: string,
  spaces?: SpaceReads,
): Promise<ConversationAccess | null> {
  const { spaceId } = conversation;
  const spaceMember =
    spaceId === undefined
      ? null
      : await (spaces?.member(spaceId, accountId) ??
          getSpaceMember(ctx, spaceId, accountId));
  if (spaceMember === null) return null;
  return {
    alerts: chosenAlerts(member),
    alertsSince: Math.max(
      member?.alertsSince ?? 0,
      spaceMember.alertsSince ?? 0,
    ),
    conversation,
    member,
    // Space members start with everything before they joined marked read.
    readBefore: member?.lastReadAt ?? spaceMember._creationTime,
    spaceAlerts: chosenAlerts(spaceMember),
  };
}

export async function requireAccess(
  ctx: QueryCtx,
  conversationId: string,
  accountId: string,
) {
  const access = await findAccess(ctx, conversationId, accountId);
  if (access === null) fail("CONVERSATION_NOT_FOUND");
  return access;
}

/** Channel read state is stored lazily, so create the row on first write. */
export async function upsertMember(
  ctx: MutationCtx,
  access: ConversationAccess,
  accountId: string,
  patch: Partial<
    Pick<
      Doc<"members">,
      "alerts" | "alertsSince" | "hiddenFromInbox" | "muted" | "pinnedAt"
    >
  >,
) {
  if (access.member !== null) {
    // An undefined value removes the field (unpinned, back in the inbox).
    await ctx.db.patch(access.member._id, patch);
    return;
  }
  await ctx.db.insert("members", {
    accountId,
    alerts: "alerts" in patch ? patch.alerts : access.alerts,
    alertsSince: patch.alertsSince,
    conversationId: access.conversation.conversationId,
    hiddenFromInbox: patch.hiddenFromInbox,
    lastReadAt: access.readBefore,
    muted: patch.muted ?? access.alerts === "none",
    pinnedAt: patch.pinnedAt,
    role: "member",
  });
}

export async function memberAddresses(
  ctx: QueryCtx,
  conversation: Doc<"conversations">,
  spaces?: SpaceReads,
) {
  if (conversation.kind === "channel") {
    const { spaceId } = conversation;
    if (spaceId === undefined) return [];
    return spaces?.members(spaceId) ?? spaceMemberAddresses(ctx, spaceId);
  }
  const members = await ctx.db
    .query("members")
    .withIndex("by_conversation_account", (index) =>
      index.eq("conversationId", conversation.conversationId),
    )
    .collect();
  return members.map((member) => member.accountId);
}

export function toMessage(message: Doc<"messages">): Message {
  return {
    attachments: message.attachments,
    authorId: message.authorId,
    authorName: message.authorName,
    body: message.body,
    conversationId: message.conversationId,
    deletedAt: message.deletedAt,
    editedAt: message.editedAt,
    emoji: message.emoji,
    linkPreview: message.linkPreview ?? null,
    linkPreviews: message.linkPreviews,
    mentions: message.mentions,
    messageId: message.messageId,
    quote: message.quote,
    sentAt: message.sentAt,
    threadId: message.threadId,
    threadOnly: message.threadOnly,
  };
}

/**
 * A row's unread: how many for a direct message or a group (the app's
 * badge counts each message), and for a channel only whether anything is
 * (it shows as a dot, and the badge counts a channel once).
 */
async function unreadOf(
  ctx: QueryCtx,
  conversation: Doc<"conversations">,
  accountId: string,
  readAt: number,
) {
  const { conversationId, kind } = conversation;
  if (kind !== "channel") {
    return unreadCount(ctx, conversationId, accountId, readAt);
  }
  return (await hasUnread(ctx, conversationId, accountId, readAt)) ? 1 : 0;
}

/**
 * `alerts` is what the conversation alerts the caller about (see
 * `alertsFor`), which the caller works out once for all they convert.
 */
export async function toConversation(
  ctx: QueryCtx,
  access: ConversationAccess,
  accountId: string,
  alerts: AlertLevel,
  spaces?: SpaceReads,
): Promise<Conversation> {
  const { conversation, member } = access;
  // Concurrent reads: an inbox converts every conversation it lists.
  const [latest, space, members, read, changedAt] = await Promise.all([
    latestMessage(ctx, conversation.conversationId),
    spaceOf(ctx, conversation.spaceId, spaces),
    // A channel's are its whole space's, which no row draws: they're
    // paged where they show (`spaceMembers`).
    conversation.kind === "channel"
      ? []
      : memberAddresses(ctx, conversation, spaces),
    readPosition(ctx, access, accountId).then(async (readAt) => ({
      readAt,
      unread: await unreadOf(ctx, conversation, accountId, readAt),
    })),
    changedAtOf(ctx, conversation),
  ]);
  const lastMessage = latest.shown;
  return {
    alerts,
    changedAt,
    conversationId: conversation.conversationId,
    kind: conversation.kind,
    lastMessage: lastMessage === null ? null : toMessage(lastMessage),
    members,
    muted: alerts === "none",
    name: conversation.name ?? null,
    pinnedAt: member?.pinnedAt,
    readAt: read.readAt,
    showInInbox:
      conversation.kind === "channel"
        ? member?.hiddenFromInbox !== true
        : undefined,
    spaceId: conversation.spaceId ?? null,
    spaceName: space?.name,
    unreadCount: read.unread,
    // Sends don't write the conversation, so its newest message (even a
    // deleted one) is when it was last messaged.
    updatedAt: Math.max(conversation.updatedAt, latest.newestSentAt ?? 0),
  };
}

/** The space and the account's membership, if it has at least `role`. */
export async function requireSpaceRole(
  ctx: QueryCtx,
  spaceId: string,
  accountId: string,
  role: "member" | "owner",
) {
  const space = await getSpace(ctx, spaceId);
  const member =
    space === null ? null : await getSpaceMember(ctx, spaceId, accountId);
  if (space === null || member === null) fail("SPACE_NOT_FOUND");
  if (role === "owner" && member.role !== "owner") fail("SPACE_OWNER_REQUIRED");
  return { member, space };
}
