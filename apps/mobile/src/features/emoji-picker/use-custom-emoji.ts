import type { CustomEmoji } from "@decentralized-convex/messages";
import type { PdsOptimisticLocalStore } from "@decentralized-convex/tanstack-query";
import { useSyncExternalStore } from "react";
// eslint-disable-next-line no-restricted-imports -- The picker and reaction bar open over any conversation; there's no route loader to preload them from.
import { useMutation, useQuery } from "@tanstack/react-query";
import { pdsMutation, pdsQuery } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import type { CustomScope } from "./custom-emoji";
import { useAccount } from "~/features/messaging/account";
import { pdsResultOr } from "~/features/messaging/results";

// Custom emoji sets as the app reads and changes them: yours, and a
// space's. Both come from your home PDS.

/** The query's arguments for your own set, or a space's. */
function setArgs(spaceId: string | undefined) {
  return spaceId === undefined ? {} : { spaceId };
}

/** Changes a set as it shows, if it's loaded. */
function showSet(
  store: PdsOptimisticLocalStore,
  spaceId: string | undefined,
  change: (emoji: readonly CustomEmoji[]) => CustomEmoji[],
) {
  const request = pds.messages.customEmoji(setArgs(spaceId));
  const shown = store.getQuery(request);
  if (shown !== undefined)
    store.setQuery(request, { emoji: change(shown.emoji) });
}

/**
 * Your custom emoji, or with `spaceId`, a space's; undefined while they
 * load, and empty from a server without custom emoji.
 */
export function useCustomEmoji(spaceId?: string) {
  const { address } = useAccount();
  const { data } = useQuery(
    pdsQuery({
      args: setArgs(spaceId),
      options: {
        select: (result) => {
          const answer = pdsResultOr(result, null);
          if (answer === undefined) return undefined;
          return answer?.[0]?.emoji ?? [];
        },
      },
      query: pds.messages.customEmoji,
      session: address,
    }),
  );
  return data;
}

/**
 * Where custom emoji are offered in a conversation (`offeredIn`): your own
 * set, and in a channel, its space's.
 */
export function useCustomScope(spaceId: string | undefined) {
  const { address } = useAccount();
  const mine = useCustomEmoji();
  const space = useCustomEmoji(spaceId);
  const loaded = [mine, spaceId === undefined ? [] : space].filter(
    (set) => set !== undefined,
  );
  const known =
    loaded.length === 2
      ? new Set(loaded.flat().map(({ id }) => id))
      : undefined;
  return {
    mine: mine ?? [],
    scope: { known, self: address, spaceId } satisfies CustomScope,
    space: spaceId === undefined ? [] : (space ?? []),
  };
}

/** Adds to and removes from your set, or a space's, showing it at once. */
export function useCustomEmojiActions(spaceId?: string) {
  const { address: session } = useAccount();
  const add = useMutation(
    pdsMutation({
      mutation: pds.messages.addCustomEmoji,
      optimisticUpdate: (store, { id, name, url }) =>
        showSet(store, spaceId, (emoji) =>
          [
            ...emoji.filter((each) => each.id !== id),
            { addedAt: Date.now(), addedBy: session, id, name, url },
          ].sort((left, right) => left.name.localeCompare(right.name)),
        ),
      session,
    }),
  );
  const remove = useMutation(
    pdsMutation({
      mutation: pds.messages.removeCustomEmoji,
      optimisticUpdate: (store, { id }) =>
        showSet(store, spaceId, (emoji) =>
          emoji.filter((each) => each.id !== id),
        ),
      session,
    }),
  );
  return { add, remove };
}

/** A custom emoji still uploading: shown from the device until it's added. */
export interface PendingEmoji {
  readonly id: string;
  readonly name: string;
  /** Whose set: an account's address or a space's ID. */
  readonly owner: string;
  readonly localUri: string;
}

// In memory: an upload doesn't outlive the app.
let pending = new Array<PendingEmoji>();
const listeners = new Set<() => void>();

function setPending(next: PendingEmoji[]) {
  pending = next;
  for (const listener of listeners) listener();
}

export function addPending(emoji: PendingEmoji) {
  setPending([...pending, emoji]);
}

export function dropPending(id: string) {
  setPending(pending.filter((each) => each.id !== id));
}

/** The emoji still uploading into a set. */
export function usePendingEmoji(owner: string) {
  const all = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => pending,
  );
  return all.filter((each) => each.owner === owner);
}

/** A channel's space, as custom emoji are offered by; none elsewhere. */
export function spaceOf(
  conversation:
    | { readonly spaceId: string | null; readonly spaceName?: string }
    | undefined,
) {
  const id = conversation?.spaceId ?? null;
  return id === null ? undefined : { id, name: conversation?.spaceName ?? "" };
}
