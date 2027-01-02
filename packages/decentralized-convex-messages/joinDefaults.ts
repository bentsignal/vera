import type { Doc } from "./_generated/dataModel.js";
import type { MutationCtx } from "./_generated/server.js";
import { fail } from "./model.ts";
import { MAX_INBOX_CHANNELS } from "./shapes.ts";

// What a channel starts people who join its space with: in their Inbox
// or not, muted or not. Channels from before these settings show and
// aren't muted. The settings only ever make the member rows a person
// would write by changing their own settings, and only for people
// without one, so nothing reads them after someone joins.

/** Fails `TOO_MANY_INBOX_CHANNELS` if the space already shows its most. */
export async function requireInboxRoom(
  ctx: MutationCtx,
  spaceId: string,
  except?: string,
) {
  const shown = await Promise.all(
    [true, undefined].map((value) =>
      ctx.db
        .query("conversations")
        .withIndex("by_space_join_inbox", (index) =>
          index.eq("spaceId", spaceId).eq("joinShowsInInbox", value),
        )
        .take(MAX_INBOX_CHANNELS + 1),
    ),
  );
  const others = shown
    .flat()
    .filter(({ conversationId }) => conversationId !== except);
  if (others.length >= MAX_INBOX_CHANNELS) fail("TOO_MANY_INBOX_CHANNELS");
}

/**
 * The member row someone new to a channel starts with: their own if they
 * have one, else one hiding or muting it as the channel says, else none.
 * `readBefore` is when they joined the space.
 */
export async function joinMember(
  ctx: MutationCtx,
  accountId: string,
  channel: Doc<"conversations">,
  readBefore: number,
  own: Doc<"members"> | null,
) {
  if (own !== null) return own;
  const hidden = channel.joinShowsInInbox === false;
  const muted = channel.joinMuted === true;
  if (!hidden && !muted) return null;
  const id = await ctx.db.insert("members", {
    accountId,
    conversationId: channel.conversationId,
    lastReadAt: readBefore,
    role: "member",
    ...(muted ? { alerts: "none" as const, muted: true } : { muted: false }),
    ...(hidden ? { hiddenFromInbox: true } : {}),
  });
  return ctx.db.get(id);
}
