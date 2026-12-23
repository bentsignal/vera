import type { Channel, Space } from "@decentralized-convex/messages";
import type { PdsOptimisticLocalStore } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import {
  byPosition,
  positionAfter,
  withPin,
  withPinForEveryone,
  withPinOrder,
  withPinOrderForEveryone,
} from "./channel-lists";
import { updateSpace } from "./space-cache";

// A space's channels as the cache holds them: in each space's first page
// and its pinned lists, and in the pages and searches loaded after.

type Store = PdsOptimisticLocalStore;

function changeList(
  channels: readonly Channel[],
  conversationId: string,
  change: (channel: Channel) => Channel | null,
) {
  return channels.flatMap((item) => {
    if (item.conversationId !== conversationId) return [item];
    const changed = change(item);
    return changed === null ? [] : [changed];
  });
}

/** The channels a space's own result lists, some of them twice. */
function listed(space: Space) {
  return [
    ...space.channels,
    ...(space.pinnedChannels ?? []),
    ...(space.everyonePins ?? []),
  ];
}

/** Every loaded space's ID. */
function loadedSpaceIds(store: Store) {
  return new Set([
    ...store.getAllQueries(pds.messages.space).map(({ args }) => args.spaceId),
    ...store
      .getAllQueries(pds.messages.spaces)
      .flatMap(({ value }) => value ?? [])
      .map(({ spaceId }) => spaceId),
  ]);
}

/** Changes a channel wherever a loaded space lists it. */
export function updateChannel(
  store: Store,
  conversationId: string,
  change: (channel: Channel) => Channel | null,
) {
  for (const spaceId of loadedSpaceIds(store)) {
    updateSpace(store, spaceId, (space) => {
      if (!listed(space).some((item) => item.conversationId === conversationId))
        return space;
      function changed(channels: readonly Channel[]) {
        return changeList(channels, conversationId, change);
      }
      return {
        ...space,
        channels: changed(space.channels),
        ...(space.everyonePins && {
          everyonePins: changed(space.everyonePins),
        }),
        ...(space.pinnedChannels && {
          pinnedChannels: changed(space.pinnedChannels),
        }),
      };
    });
  }
  for (const { request, value } of store.getAllQueries(
    pds.messages.spaceChannels,
  )) {
    if (value == null) continue;
    store.setQuery(request, {
      ...value,
      channels: changeList(value.channels, conversationId, change),
    });
  }
}

/** A loaded channel, and the space it's in. */
function findChannel(store: Store, conversationId: string) {
  function match(item: Channel) {
    return item.conversationId === conversationId;
  }
  const spaces = [
    ...store.getAllQueries(pds.messages.space).map(({ value }) => value),
    ...store
      .getAllQueries(pds.messages.spaces)
      .flatMap(({ value }) => value ?? []),
  ];
  for (const space of spaces) {
    if (space == null) continue;
    const channel = listed(space).find(match);
    if (channel !== undefined) return { channel, spaceId: space.spaceId };
  }
  for (const { args, value } of store.getAllQueries(
    pds.messages.spaceChannels,
  )) {
    const channel = value?.channels.find(match);
    if (channel !== undefined) return { channel, spaceId: args.spaceId };
  }
  return undefined;
}

/** Changes a channel's pins wherever it's loaded, then its space's lists. */
function changePins(
  store: Store,
  conversationId: string,
  change: (channel: Channel) => Channel,
  place: (space: Space, changed: Channel) => Partial<Space>,
) {
  const found = findChannel(store, conversationId);
  updateChannel(store, conversationId, change);
  if (found === undefined) return;
  const changed = change(found.channel);
  updateSpace(store, found.spaceId, (space) => ({
    ...space,
    ...place(space, changed),
  }));
}

/** Shows a channel on your own page of its space, or taken off it. */
export function showPin(
  store: Store,
  args: { conversationId: string; pinned: boolean },
) {
  const pinned = args.pinned ? true : undefined;
  changePins(
    store,
    args.conversationId,
    (channel) => ({
      ...channel,
      pinned,
      // The space's own pin only comes back.
      pinnedByCaller: channel.pinnedForEveryone === true ? undefined : pinned,
    }),
    withPin,
  );
}

/**
 * Shows a channel pinned to everyone's page of its space, or taken off
 * it; one you pinned yourself stays on yours.
 */
export function showPinForEveryone(
  store: Store,
  args: { conversationId: string; pinned: boolean },
) {
  const pinned = args.pinned ? true : undefined;
  changePins(
    store,
    args.conversationId,
    (channel) => ({
      ...channel,
      pinned: pinned ?? channel.pinnedByCaller,
      pinnedForEveryone: pinned,
    }),
    withPinForEveryone,
  );
}

interface PinOrder {
  conversationIds: readonly string[];
  spaceId: string;
}

/** Shows your own page of a space in a new order. */
export function showPinOrder(store: Store, args: PinOrder) {
  updateSpace(store, args.spaceId, (space) => ({
    ...space,
    ...withPinOrder(space, args.conversationIds),
  }));
}

/** Shows a space's pins for everyone in a new order. */
export function showPinOrderForEveryone(store: Store, args: PinOrder) {
  updateSpace(store, args.spaceId, (space) => ({
    ...space,
    ...withPinOrderForEveryone(space, args.conversationIds),
  }));
}

/** Shows a channel just after another in its space's list, or first. */
export function showMoveChannel(
  store: Store,
  args: { after: string | null; conversationId: string },
) {
  const spaceId = findChannel(store, args.conversationId)?.spaceId;
  if (spaceId === undefined) return;
  const loaded = new Map<string, Channel>();
  for (const channel of loadedChannels(store, spaceId)) {
    loaded.set(channel.conversationId, channel);
  }
  const position = positionAfter([...loaded.values()], args);
  updateChannel(store, args.conversationId, (channel) => ({
    ...channel,
    position,
  }));
  updateSpace(store, spaceId, (space) => ({
    ...space,
    channels: byPosition(space.channels),
  }));
}

/** Every loaded channel of a space: its first page, and those after. */
function loadedChannels(store: Store, spaceId: string) {
  const space =
    store.getQuery(pds.messages.space({ spaceId })) ??
    store
      .getAllQueries(pds.messages.spaces)
      .flatMap(({ value }) => value ?? [])
      .find((each) => each.spaceId === spaceId);
  return [
    ...(space?.channels ?? []),
    ...store
      .getAllQueries(pds.messages.spaceChannels)
      .filter(({ args }) => args.spaceId === spaceId)
      .flatMap(({ value }) => value?.channels ?? []),
  ];
}
