import type { Channel, Space } from "@decentralized-convex/messages";
import type { PdsOptimisticLocalStore } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import { updateSpace } from "./space-cache";

// A space's channels as the cache holds them: in each space's first page
// and pinned list, and in the pages and searches loaded after.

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

function lists(space: Space, conversationId: string) {
  return [...space.channels, ...(space.pinnedChannels ?? [])].some(
    (item) => item.conversationId === conversationId,
  );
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
    updateSpace(store, spaceId, (space) =>
      lists(space, conversationId)
        ? {
            ...space,
            channels: changeList(space.channels, conversationId, change),
            ...(space.pinnedChannels === undefined
              ? {}
              : {
                  pinnedChannels: changeList(
                    space.pinnedChannels,
                    conversationId,
                    change,
                  ),
                }),
          }
        : space,
    );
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
    const channel = [...space.channels, ...(space.pinnedChannels ?? [])].find(
      match,
    );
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

/**
 * Changes a channel's pins wherever it's loaded, and the pinned list on
 * its space's page: the account's own pins in the order pinned, then the
 * space's by position, as the PDS answers.
 */
function changePins(
  store: Store,
  conversationId: string,
  change: (channel: Channel) => Channel,
) {
  const found = findChannel(store, conversationId);
  updateChannel(store, conversationId, change);
  if (found === undefined) return;
  const changed = change(found.channel);
  updateSpace(store, found.spaceId, (space) => {
    const pinned = space.pinnedChannels ?? [];
    const listed = pinned.some(
      (item) => item.conversationId === conversationId,
    );
    const next = (listed ? pinned : [...pinned, changed]).filter(
      (item) => item.pinned === true,
    );
    return {
      ...space,
      pinnedChannels: [
        ...next.filter((item) => item.pinnedByCaller === true),
        ...next
          .filter((item) => item.pinnedByCaller !== true)
          .sort((left, right) => left.position - right.position),
      ],
    };
  });
}

/** Shows a channel on your own page of its space, or taken off it. */
export function showPin(
  store: Store,
  args: { conversationId: string; pinned: boolean },
) {
  const pinned = args.pinned ? true : undefined;
  changePins(store, args.conversationId, (channel) => ({
    ...channel,
    pinned,
    // The space's own pin only comes back.
    pinnedByCaller: channel.pinnedForEveryone === true ? undefined : pinned,
  }));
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
  changePins(store, args.conversationId, (channel) => ({
    ...channel,
    pinned: pinned ?? channel.pinnedByCaller,
    pinnedForEveryone: pinned,
  }));
}
