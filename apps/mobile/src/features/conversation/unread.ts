import type { Conversation } from "@decentralized-convex/messages";

import { formatShortDay } from "../../lib/format.ts";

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
  /**
   * Whether `unreadCount` is all of them. A channel's is only whether
   * anything is unread (0 or 1), and one not yet numbered stops counting
   * at `SCANNED_UP_TO`.
   */
  readonly counted: boolean;
}

/**
 * Where a PDS stops counting a conversation it hasn't numbered yet, one
 * message at a time (`MAX_UNREAD` + 1 in the messages package). Numbered
 * ones are counted exactly, so only this many is unsure.
 */
const SCANNED_UP_TO = 100;

/**
 * Your place in `conversation` to keep for while it's open, or null with
 * nothing unread (or from a PDS that doesn't say where you'd read up to).
 * One marked unread with nothing new since has no place either.
 */
export function readPlaceOf(
  conversation: Pick<
    Conversation,
    "kind" | "readAt" | "unreadCount" | "updatedAt"
  >,
) {
  const { kind, readAt, unreadCount, updatedAt } = conversation;
  if (readAt === undefined || unreadCount === 0) return null;
  if (updatedAt <= readAt) return null;
  return {
    counted: kind !== "channel" && unreadCount !== SCANNED_UP_TO,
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

/** The most the pill counts to: past it, "999+ unread". */
const MAX_COUNTED = 999;

/**
 * "12 unread", or "50+ unread" while a channel's are only partly loaded,
 * and "999+ unread" past `MAX_COUNTED`.
 */
function labelOf(count: number, exact: boolean) {
  if (count > MAX_COUNTED) return `${String(MAX_COUNTED)}+ unread`;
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
  // is 1), as is one the PDS stopped counting.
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

/**
 * "New messages", or with the day of the header it stands in for: "New
 * messages · Today", "New messages · Wed, Sep 30". Short, so it stays one
 * line at large text sizes; the messages under it show their times.
 */
export function unreadLabel(
  { date, header }: { date: Date; header?: "day" | "time" },
  now?: Date,
) {
  if (header === undefined) return "New messages";
  return `New messages · ${formatShortDay(date, now)}`;
}
