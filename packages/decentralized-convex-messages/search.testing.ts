import type { Doc } from "./_generated/dataModel.js";
import { fakeCtx } from "./fakeCtx.ts";
import { indexWords } from "./messageWords.ts";

// Tests only: conversations and messages to search (search.test.ts,
// searchPaging.test.ts).

export const ME = "me@vera.chat";
export const MAYA = "maya@vera.chat";
export const GROUP = "group:vera.chat:1";
export const LEFT = "group:vera.chat:2";
export const CHANNEL = "channel:vera.chat:1";
export const HIDDEN = "channel:vera.chat:2";
export const OTHER_SPACE = "channel:vera.chat:3";

function member(conversationId: string, accountId: string) {
  return {
    accountId,
    conversationId,
    lastReadAt: 0,
    muted: false,
    role: "member",
  };
}

export function message(
  messageId: string,
  conversationId: string,
  body: string,
  extra: Record<string, unknown> = {},
) {
  return {
    attachments: [],
    authorId: MAYA,
    authorName: "Maya",
    body,
    conversationId,
    messageId,
    sentAt: Number(messageId.slice(1)),
    ...extra,
  };
}

/**
 * Me in a group, a group I left, and a space whose channels I read (one
 * left out of my inbox), plus a space I'm not in.
 */
export function fixture({ filled = false } = {}) {
  const fake = fakeCtx({
    conversations: [
      {
        conversationId: GROUP,
        createdBy: MAYA,
        kind: "group",
        name: "Crew",
        updatedAt: 1,
      },
      {
        conversationId: LEFT,
        createdBy: MAYA,
        kind: "group",
        name: "Old",
        updatedAt: 1,
      },
      {
        conversationId: CHANNEL,
        createdBy: MAYA,
        kind: "channel",
        name: "general",
        spaceId: "space:1",
        updatedAt: 1,
      },
      {
        conversationId: HIDDEN,
        createdBy: MAYA,
        kind: "channel",
        name: "random",
        spaceId: "space:1",
        updatedAt: 1,
      },
      {
        conversationId: OTHER_SPACE,
        createdBy: MAYA,
        kind: "channel",
        name: "secret",
        spaceId: "space:2",
        updatedAt: 1,
      },
    ],
    inboxEntries: filled
      ? [
          {
            accountId: ME,
            activityAt: 3,
            conversationId: GROUP,
            section: "chats",
          },
          {
            accountId: ME,
            activityAt: 2,
            conversationId: CHANNEL,
            section: "channels",
            spaceId: "space:1",
          },
          {
            accountId: ME,
            activityAt: 1,
            conversationId: HIDDEN,
            section: "hidden",
            spaceId: "space:1",
          },
        ]
      : [],
    members: [
      member(GROUP, ME),
      member(GROUP, MAYA),
      member(LEFT, MAYA),
      { ...member(HIDDEN, ME), hiddenFromInbox: true },
    ],
    messages: [
      message("m1", GROUP, "Pizza at Luigi's tonight?"),
      message("m2", GROUP, "pizza again"),
      message("m3", LEFT, "Pizza tonight, after you left"),
      message("m4", CHANNEL, "Who brings pizza tonight"),
      message("m5", OTHER_SPACE, "secret pizza tonight"),
      message("m6", GROUP, "", { deletedAt: 6 }),
      message("m7", GROUP, "pizza tonight in the thread", {
        threadId: "m1",
        threadOnly: true,
      }),
      message("m8", HIDDEN, "late pizza tonight"),
    ],
    sequencing: filled ? [{ done: true, key: "inboxFill" }] : [],
    spaceMembers: [
      { accountId: ME, role: "member", spaceId: "space:1" },
      { accountId: MAYA, role: "member", spaceId: "space:2" },
    ],
    spaces: [
      { name: "Bot Lounge", spaceId: "space:1" },
      { name: "Hidden", spaceId: "space:2" },
    ],
  });
  return fake;
}

/** Indexes every message, as sending them would have. */
export async function indexed(fake: ReturnType<typeof fakeCtx>) {
  for (const row of fake.rows("messages")) {
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- The fake's rows are untyped.
    await indexWords(fake.ctx, row as unknown as Doc<"messages">);
  }
  return fake;
}

export function setup(options: { filled?: boolean } = {}) {
  return indexed(fixture(options));
}

export function ids(found: { messages: readonly { messageId: string }[] }) {
  return found.messages.map(({ messageId }) => messageId);
}
