import type { Channel, Space } from "@decentralized-convex/messages";
import type { PdsOptimisticLocalStore } from "@decentralized-convex/tanstack-query";
import { MAX_PINNED_CHANNELS } from "@decentralized-convex/messages";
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

/** Shows a channel pinned to its space's page, or taken off it. */
export function showPin(
  store: Store,
  args: { conversationId: string; pinned: boolean },
) {
  const { conversationId, pinned } = args;
  const found = findChannel(store, conversationId);
  updateChannel(store, conversationId, (channel) => ({ ...channel, pinned }));
  if (found === undefined) return;
  updateSpace(store, found.spaceId, (space) => {
    const others = (space.pinnedChannels ?? []).filter(
      (item) => item.conversationId !== conversationId,
    );
    const next = pinned
      ? [...others, { ...found.channel, pinned }]
          .sort((left, right) => left.position - right.position)
          .slice(0, MAX_PINNED_CHANNELS)
      : others;
    return { ...space, pinnedChannels: next };
  });
}
