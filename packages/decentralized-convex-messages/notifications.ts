import { v } from "convex/values";

import type { ActionCtx } from "./_generated/server.js";
import type { ReplyPush } from "./listeners.ts";
import { internal } from "./_generated/api.js";
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "./_generated/server.js";
import { badgeFor, settleBadge } from "./badgeCache.ts";
import { badgeCount } from "./badges.ts";
import { badgeCounts, badgeField, deliver, recipientOf } from "./delivery.ts";
import { listeners } from "./listeners.ts";
import { noteWordsSaid, wordCandidates } from "./mentions.ts";
import { getConversation, getSpace, memberAddresses } from "./model.ts";
import { listNames } from "./naming.ts";
import { inboxKind, said } from "./protocol.ts";
import {
  accountProfile,
  ANDROID_DELIVERY,
  conversationName,
  displayNames,
  previewText,
  wordsSaid,
} from "./pushParts.ts";
import { pushPlan } from "./readers.ts";
import { wantsPush } from "./settings.ts";

/**
 * How long a push waits for someone who has its conversation on screen to
 * read the message (see readers.ts). Their app shows the message about as
 * soon as it's sent and marks it read within a couple of seconds, or at
 * once when it's put away.
 */
export const READING_HOLD_MS = 4000;

/**
 * Who to notify about a message now (see `listeners`), who to notify once
 * they've had a moment to read it (`holding`, see `pushPlan`), and what to
 * show them. With `held`, only those accounts, unless they read it since.
 */
export const targets = internalQuery({
  args: { held: v.optional(v.array(v.string())), messageId: v.string() },
  handler: async (ctx, { held, messageId }) => {
    const message = await ctx.db
      .query("messages")
      .withIndex("by_message", (index) => index.eq("messageId", messageId))
      .unique();
    if (message === null || message.deletedAt !== undefined) return null;
    const conversation = await getConversation(ctx, message.conversationId);
    if (conversation === null) return null;

    const members = await memberAddresses(ctx, conversation);
    const recipients: (ReturnType<typeof recipientOf> & {
      reply: ReplyPush;
    })[] = [];
    const heard = await listeners(ctx, message, conversation, members);
    const plan = await pushPlan(
      ctx,
      message,
      heard.map(({ accountId }) => accountId),
      held,
    );
    for (const { accountId, reply } of heard) {
      if (plan.get(accountId) !== "now") continue;
      const rows = await ctx.db
        .query("pushTokens")
        .withIndex("by_account", (index) => index.eq("accountId", accountId))
        .collect();
      recipients.push(...rows.map((row) => ({ ...recipientOf(row), reply })));
    }
    return {
      body: previewText(message),
      recipients,
      // Who it may say the words of, which `send` notes before it pushes.
      words: {
        ...(await wordCandidates(ctx, message, conversation, members)),
        text: message.body,
      },
      conversationId: conversation.conversationId,
      conversationName: await conversationName(ctx, conversation),
      holding: [...plan].flatMap(([accountId, when]) =>
        when === "hold" ? [accountId] : [],
      ),
      messageId: message.messageId,
      // A group without a name is titled with the other members' names,
      // which differ for each recipient.
      unnamedGroupMembers:
        conversation.kind === "group" && conversation.name === undefined
          ? members
          : null,
      kind: conversation.kind,
      senderId: message.authorId,
      senderName: message.authorName,
      threadId: message.threadId ?? null,
      threadOnly: message.threadOnly === true,
    };
  },
});

/** Counts a message as @mentioning those whose words it says. */
export const noteWords = internalMutation({
  args: {
    messageId: v.string(),
    said: v.array(v.object({ accountId: v.string(), said })),
  },
  handler: (ctx, args) => noteWordsSaid(ctx, args.messageId, args.said),
});

/** A reply push's body: what it is, then the reply. */
function replyBody(reply: ReplyPush, body: string) {
  if (reply === null) return body;
  const what =
    reply === "yours" ? "Replied to your message" : "Replied in a thread";
  return body.length === 0 ? what : `${what}: ${body}`;
}

/**
 * The account's app icon badge for a push (see `countBadge`), read in its
 * own query so a push to a large space doesn't count every member in one
 * transaction. For an app with a Home badge (`inbox`), built on the count
 * saved moments before when it can be, with what to settle it with
 * (`settleBadge`, badgeCache.ts).
 */
export const badge = internalQuery({
  args: {
    accountId: v.string(),
    inbox: v.optional(v.array(inboxKind)),
    key: v.string(),
    messageId: v.optional(v.string()),
    threads: v.optional(v.boolean()),
  },
  handler: async (ctx, { accountId, inbox, key, messageId, threads }) => {
    if (inbox === undefined) {
      const shows = { mentions: true, threads: threads === true };
      return { count: await badgeCount(ctx, accountId, shows), settle: null };
    }
    return badgeFor(ctx, {
      accountId,
      inbox,
      key,
      messageId,
      threads: threads === true,
    });
  },
});

/** Saves what `badge` found for the pushes after it (see `settleBadge`). */
export const settledBadge = internalMutation({
  args: {
    accountId: v.string(),
    settle: v.object({
      entry: v.object({
        count: v.number(),
        countedAt: v.number(),
        key: v.string(),
        rows: v.array(
          v.object({ conversationId: v.string(), count: v.number() }),
        ),
      }),
      fresh: v.boolean(),
      live: v.boolean(),
      version: v.union(v.number(), v.null()),
    }),
  },
  handler: (ctx, { accountId, settle }) => settleBadge(ctx, accountId, settle),
});

/** Who to tell about new space invitations, and the space's name. */
export const inviteTargets = internalQuery({
  args: { accountIds: v.array(v.string()), spaceId: v.string() },
  handler: async (ctx, { accountIds, spaceId }) => {
    const space = await getSpace(ctx, spaceId);
    if (space === null) return null;
    const recipients: ReturnType<typeof recipientOf>[] = [];
    for (const accountId of accountIds) {
      // Skip anyone who already answered before this ran.
      const invite = await ctx.db
        .query("spaceInvites")
        .withIndex("by_space_account", (index) =>
          index.eq("spaceId", spaceId).eq("accountId", accountId),
        )
        .unique();
      if (invite === null) continue;
      if (!(await wantsPush(ctx, accountId, "invites"))) continue;
      const rows = await ctx.db
        .query("pushTokens")
        .withIndex("by_account", (index) => index.eq("accountId", accountId))
        .collect();
      recipients.push(...rows.map(recipientOf));
    }
    return { recipients, spaceName: space.name };
  },
});

/**
 * The message's `targets`. A message that says someone's name or keyword
 * counts as @mentioning them, so they hear of it as they would a mention,
 * once: the first look notes it and looks again. A held push's listeners
 * include them already.
 */
async function sendTargets(
  ctx: ActionCtx,
  messageId: string,
  held: string[] | undefined,
) {
  const first = await ctx.runQuery(internal.notifications.targets, {
    held,
    messageId,
  });
  if (first === null || held !== undefined) return first;
  const words = await wordsSaid(first.words);
  if (words.length === 0) return first;
  await ctx.runMutation(internal.notifications.noteWords, {
    messageId,
    said: words,
  });
  return ctx.runQuery(internal.notifications.targets, { messageId });
}

/**
 * Sends one Expo push per recipient device. iOS shows it as a communication
 * notification: the app's Notification Service Extension reads `data`
 * (sender, avatar, conversation) and turns it into a message intent, so the
 * sender's photo becomes the icon. Without the extension, the title is the
 * sender and the subtitle names the group or channel.
 */
export const send = internalAction({
  args: { held: v.optional(v.array(v.string())), messageId: v.string() },
  handler: async (ctx, { held, messageId }) => {
    const target = await sendTargets(ctx, messageId, held);
    if (target === null) return;
    // Those reading its conversation hear of it only if they haven't read
    // it by the time the hold is over.
    if (target.holding.length > 0) {
      await ctx.scheduler.runAfter(
        READING_HOLD_MS,
        internal.notifications.send,
        { held: target.holding, messageId },
      );
    }
    const { recipients } = target;
    if (recipients.length === 0) return;
    const [sender, badges, memberNames] = await Promise.all([
      accountProfile(target.senderId),
      badgeCounts(ctx, recipients, messageId),
      displayNames([...(target.unnamedGroupMembers ?? [])].sort()),
    ]);
    const senderName = sender?.displayName ?? target.senderName;
    const { conversationName: name } = target;
    /** An unnamed group's title leaves out whoever it's for. */
    function conversationNameFor(accountId: string) {
      const others = memberNames.filter(([member]) => member !== accountId);
      return others.length === 0
        ? name
        : listNames(others.map(([, other]) => other));
    }

    await deliver(
      ctx,
      recipients.map((recipient) => {
        const { accountId, reply, token } = recipient;
        const conversationName = conversationNameFor(accountId);
        // A reply kept in its thread opens the thread. Its `messageId` is
        // the original, where apps from before threads open the
        // conversation, since the reply isn't in it.
        const thread =
          target.threadOnly && target.threadId !== null
            ? {
                messageId: target.threadId,
                replyId: target.messageId,
                threadId: target.threadId,
              }
            : {};
        return {
          ...badgeField(badges, recipient),
          body: replyBody(reply, target.body),
          // A device signed into several accounts opens the message as
          // the account it was sent to.
          data: {
            accountId,
            conversationId: target.conversationId,
            conversationName,
            kind: target.kind,
            messageId: target.messageId,
            senderAvatarUrl: sender?.avatarUrl ?? null,
            senderId: target.senderId,
            senderName,
            ...thread,
          },
          ...ANDROID_DELIVERY,
          // Lets the iOS Notification Service Extension rewrite it.
          mutableContent: true,
          sound: "default",
          ...(conversationName === null ? {} : { subtitle: conversationName }),
          threadId: target.conversationId,
          title: senderName,
          to: token,
        };
      }),
    );
  },
});

/**
 * Tells newly invited people about a space invitation. `data.kind` is
 * `spaceInvite` and `data.spaceId` names the space, so the app can open its
 * invites and dismiss the notification once the invite is answered.
 */
export const sendInvite = internalAction({
  args: {
    accountIds: v.array(v.string()),
    invitedBy: v.string(),
    spaceId: v.string(),
  },
  handler: async (ctx, { accountIds, invitedBy, spaceId }) => {
    const target = await ctx.runQuery(internal.notifications.inviteTargets, {
      accountIds,
      spaceId,
    });
    if (target === null || target.recipients.length === 0) return;
    const [inviter, badges] = await Promise.all([
      accountProfile(invitedBy),
      badgeCounts(ctx, target.recipients),
    ]);
    const inviterName = inviter?.displayName ?? invitedBy.split("@")[0];
    await deliver(
      ctx,
      target.recipients.map((recipient) => ({
        ...badgeField(badges, recipient),
        body: `${inviterName} invited you to join ${target.spaceName}`,
        data: {
          accountId: recipient.accountId,
          invitedBy,
          kind: "spaceInvite",
          spaceId,
          spaceName: target.spaceName,
        },
        ...ANDROID_DELIVERY,
        sound: "default",
        title: target.spaceName,
        to: recipient.token,
      })),
    );
  },
});
export const removeTokens = internalMutation({
  args: { tokens: v.array(v.string()) },
  handler: async (ctx, { tokens }) => {
    for (const token of tokens) {
      const rows = await ctx.db
        .query("pushTokens")
        .withIndex("by_token", (index) => index.eq("token", token))
        .collect();
      for (const row of rows) await ctx.db.delete(row._id);
    }
  },
});
