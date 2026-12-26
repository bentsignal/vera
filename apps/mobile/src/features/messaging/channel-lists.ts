import type { Channel } from "@decentralized-convex/messages";

// Where a space's channels go as pins and their order change, as its PDS
// answers (spacePins.ts and channelOrder.ts in the Messages plugin), so a
// change shows at once and nothing moves when the answer comes.

/** The pins with a channel after the others, or without it. */
export function withPin(
  pins: readonly Channel[] = [],
  channel: Channel,
  pinned: boolean,
) {
  const others = pins.filter(
    (each) => each.conversationId !== channel.conversationId,
  );
  return pinned ? [...others, channel] : others;
}

/** The pins in `ids` first, as it has them, then the rest as given. */
export function inOrder(pins: readonly Channel[] = [], ids: readonly string[]) {
  const listed = new Set(ids);
  return [
    ...[...listed].flatMap((id) =>
      pins.filter((each) => each.conversationId === id),
    ),
    ...pins.filter((each) => !listed.has(each.conversationId)),
  ];
}

/** Channels as a space lists them. */
export function byPosition(channels: readonly Channel[]) {
  return [...channels].sort(
    (left, right) =>
      left.position - right.position || left.name.localeCompare(right.name),
  );
}

/**
 * The position that puts a channel just after `after` in a space's
 * list, or first when it's null.
 */
export function positionAfter(
  channels: readonly Channel[],
  { after, conversationId }: { after: string | null; conversationId: string },
) {
  const others = byPosition(channels).filter(
    (each) => each.conversationId !== conversationId,
  );
  const index = others.findIndex((each) => each.conversationId === after);
  const low = others[index]?.position;
  const high = others[index + 1]?.position;
  if (low === undefined) return high === undefined ? 0 : high - 1;
  return high === undefined ? low + 1 : (low + high) / 2;
}
