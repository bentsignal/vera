import type { Conversation } from "@decentralized-convex/messages";

// What you hadn't read when you opened a conversation: how many messages,
// and the oldest of them, where "New messages" goes and the unread pill
// jumps to. It comes from your own read place (`readAt`), which nobody
// else sees, taken once on opening, since the open conversation marks
// everything read right away (`useMarkRead`).

/** Your place in a conversation as it opened, when anything was unread. */
export interface ReadPlace {
  /** When the last message you'd seen was sent. */
  readonly readAt: number;
  /** Its newest message then: anything later arrived while it was open. */
  readonly until: number;
  /** The PDS's count: how many in a direct message or a group. */
  readonly unreadCount: number;
  /** A channel's count is only whether anything is unread (0 or 1). */
  readonly counted: boolean;
}

/**
 * Your place in `conversation` to keep for while it's open, or null with
 * nothing unread (or from a PDS that doesn't say where you'd read up to).
 */
export function readPlaceOf(
  conversation: Pick<
    Conversation,
    "kind" | "readAt" | "unreadCount" | "updatedAt"
  >,
) {
  const { kind, readAt, unreadCount, updatedAt } = conversation;
  if (readAt === undefined || unreadCount === 0) return null;
  return {
    counted: kind !== "channel",
    readAt,
    unreadCount,
    until: updatedAt,
  } satisfies ReadPlace;
}

interface ShownMessage {
  readonly id: string;
  readonly authorId: string;
  readonly sentAt: Date;
  readonly deleted?: boolean;
}

/**
 * The messages you hadn't read among those loaded (oldest first): others'
 * that still show, sent after your place and by the time it opened, as
 * the PDS counts them.
 */
function unreadAmong(
  messages: readonly ShownMessage[],
  self: string,
  place: ReadPlace,
) {
  return messages.filter((message) => {
    const sentAt = message.sentAt.getTime();
    return (
      message.authorId !== self &&
      message.deleted !== true &&
      sentAt > place.readAt &&
      sentAt <= place.until
    );
  });
}

/** "12 unread", or "50+ unread" while a channel's are only partly loaded. */
function labelOf(count: number, exact: boolean) {
  return `${String(count)}${exact ? "" : "+"} unread`;
}

/**
 * What you hadn't read on opening, given the messages loaded so far:
 * how many (`label`, `count`), and the oldest of them (`firstId`) once
 * the loaded messages reach back to your place (`reached`).
 */
export function unreadState(
  messages: readonly ShownMessage[],
  {
    hasOlder,
    place,
    self,
  }: { hasOlder: boolean; place: ReadPlace | null; self: string },
) {
  if (place === null) {
    return { count: 0, firstId: undefined, label: "", reached: true };
  }
  const unread = unreadAmong(messages, self, place);
  const oldest = messages[0]?.sentAt.getTime();
  const reached = !hasOlder || (oldest !== undefined && oldest <= place.readAt);
  // Until they're all loaded, a direct message's or group's count is the
  // PDS's; a channel's is what's loaded so far, and more (its PDS count
  // is 1).
  const count = reached
    ? unread.length
    : Math.max(place.unreadCount, unread.length);
  return {
    count,
    firstId: reached ? unread[0]?.id : undefined,
    label: labelOf(count, reached || place.counted),
    reached,
  };
}
