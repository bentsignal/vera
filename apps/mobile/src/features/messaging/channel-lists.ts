import type { Channel, Space } from "@decentralized-convex/messages";

// Where a space's channels go as pins and their order change, as its PDS
// answers (spacePins.ts and channelOrder.ts in the Messages plugin), so a
// change shows at once and nothing moves when the answer comes.

type Pins = Pick<Space, "everyonePins" | "pinnedChannels">;

function has(channels: readonly Channel[], { conversationId }: Channel) {
  return channels.some((each) => each.conversationId === conversationId);
}

function without(channels: readonly Channel[], { conversationId }: Channel) {
  return channels.filter((each) => each.conversationId !== conversationId);
}

/** The channels in `ids` first, as it has them, then the rest as given. */
function inOrder(channels: readonly Channel[], ids: readonly string[]) {
  const listed = new Set(ids);
  return [
    ...[...listed].flatMap((id) =>
      channels.filter((each) => each.conversationId === id),
    ),
    ...channels.filter((each) => !listed.has(each.conversationId)),
  ];
}

/** A page as it is until reordered: your own pins, then the space's. */
function usualOrder(page: readonly Channel[], shared: readonly Channel[]) {
  const own = page.filter((each) => each.pinnedByCaller === true);
  const rest = page.filter((each) => each.pinnedByCaller !== true);
  return [
    ...own,
    ...inOrder(
      rest,
      shared.map((each) => each.conversationId),
    ),
  ];
}

/** Whether a page still follows the space's order (see `orderPins`). */
function followsSpace(page: readonly Channel[], shared: readonly Channel[]) {
  return usualOrder(page, shared).every((each, index) => each === page[index]);
}

/**
 * A space's pins once `changed` was pinned to your own page or taken off
 * it (its own fields say which).
 */
export function withPin(
  { everyonePins = [], pinnedChannels = [] }: Pins,
  changed: Channel,
) {
  const page = without(pinnedChannels, changed);
  if (changed.pinned !== true) return { pinnedChannels: page };
  if (changed.pinnedByCaller === true) {
    // After your other pins.
    const end = page.findLastIndex((each) => each.pinnedByCaller === true) + 1;
    return {
      pinnedChannels: [...page.slice(0, end), changed, ...page.slice(end)],
    };
  }
  const next = [...page, changed];
  return {
    pinnedChannels: followsSpace(page, everyonePins)
      ? usualOrder(next, everyonePins)
      : next,
  };
}

/** The same once `changed` was pinned for everyone, or no longer is. */
export function withPinForEveryone(
  { everyonePins = [], pinnedChannels = [] }: Pins,
  changed: Channel,
) {
  const shared = without(everyonePins, changed);
  if (changed.pinnedForEveryone === true) {
    return {
      everyonePins: [...shared, changed],
      pinnedChannels: has(pinnedChannels, changed)
        ? pinnedChannels
        : [...pinnedChannels, changed],
    };
  }
  return {
    everyonePins: shared,
    pinnedChannels:
      changed.pinned === true
        ? pinnedChannels
        : without(pinnedChannels, changed),
  };
}

/** A space's pins with your own page in the order of `ids`. */
export function withPinOrder(
  { pinnedChannels = [] }: Pins,
  ids: readonly string[],
) {
  return { pinnedChannels: inOrder(pinnedChannels, ids) };
}

/**
 * The same with the space's pins in that order, and your page with them
 * unless you've changed its order.
 */
export function withPinOrderForEveryone(
  { everyonePins = [], pinnedChannels = [] }: Pins,
  ids: readonly string[],
) {
  const shared = inOrder(everyonePins, ids);
  return {
    everyonePins: shared,
    pinnedChannels: followsSpace(pinnedChannels, everyonePins)
      ? usualOrder(pinnedChannels, shared)
      : pinnedChannels,
  };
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
