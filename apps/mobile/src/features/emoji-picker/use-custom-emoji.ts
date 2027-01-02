import type { CustomEmoji } from "@decentralized-convex/messages";
import type {
  PdsOptimisticLocalStore,
  PdsQueryData,
} from "@decentralized-convex/tanstack-query";
import { useSyncExternalStore } from "react";
// eslint-disable-next-line no-restricted-imports -- The picker and reaction bar open over any conversation; there's no route loader to preload them from.
import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { pdsMutation, pdsQuery } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import type { CustomScope } from "./custom-emoji";
import { useAccount } from "~/features/messaging/account";
import { pdsResult, pdsResultOr } from "~/features/messaging/results";
import { can } from "~/features/spaces/permissions";

// Custom emoji sets as the app reads and changes them: yours, and each
// space's. All come from your home PDS.

/** The query's arguments for your own set, or a space's. */
function setArgs(spaceId: string | undefined) {
  return spaceId === undefined ? {} : { spaceId };
}

/** A set's emoji from the query's answer: empty from an older server. */
function setOf<Source>(
  result: PdsQueryData<{ emoji: CustomEmoji[] }[] | null, Source> | undefined,
) {
  const answer = pdsResultOr(result, null);
  if (answer === undefined) return undefined;
  return answer?.[0]?.emoji ?? [];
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
      options: { select: setOf },
      query: pds.messages.customEmoji,
      session: address,
    }),
  );
  return data;
}

/** A space you're in, with its custom emoji (undefined while they load). */
export interface SpaceEmoji {
  readonly id: string;
  readonly name: string;
  readonly emoji: readonly CustomEmoji[] | undefined;
}

/** Every space you're in other than `except`, with its custom emoji. */
function useOtherSpaces(except: string | undefined) {
  const { address } = useAccount();
  const { data: spaces } = useQuery(
    pdsQuery({
      args: {},
      options: { select: pdsResult },
      query: pds.messages.spaces,
      session: address,
    }),
  );
  const others = (spaces ?? []).filter(({ spaceId }) => spaceId !== except);
  const sets = useQueries({
    queries: others.map(({ spaceId }) =>
      pdsQuery({
        args: { spaceId },
        options: { select: setOf },
        query: pds.messages.customEmoji,
        session: address,
      }),
    ),
  });
  return {
    /** The spaces whose emoji you may add to (`addEmoji`). */
    adds: new Set(
      (spaces ?? [])
        .filter((space) => can(space, "addEmoji"))
        .map((space) => space.spaceId),
    ),
    loaded: spaces !== undefined,
    others: others.map(
      (space, index) =>
        ({
          emoji: sets[index]?.data,
          id: space.spaceId,
          name: space.name,
        }) satisfies SpaceEmoji,
    ),
  };
}

/**
 * The custom emoji you can use in a conversation (`offeredIn`): your own,
 * a channel's space's, then every other space's you're in.
 */
export function useCustomScope(spaceId: string | undefined) {
  const { address } = useAccount();
  const mine = useCustomEmoji();
  const space = useCustomEmoji(spaceId);
  const { adds, loaded, others } = useOtherSpaces(spaceId);
  const sets = [
    mine,
    spaceId === undefined ? [] : space,
    ...others.map(({ emoji }) => emoji),
  ];
  const known =
    loaded && sets.every((set) => set !== undefined)
      ? new Set(sets.flat().map((each) => each.id))
      : undefined;
  const spaces = new Set(others.map(({ id }) => id));
  if (spaceId !== undefined) spaces.add(spaceId);
  return {
    adds,
    mine: mine ?? [],
    /** The other spaces you're in, each with its emoji. */
    others,
    scope: { known, self: address, spaces } satisfies CustomScope,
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
/** The uploads still adding to `owner`'s set, read outside rendering. */
export function pendingFor(owner: string) {
  return pending.filter((each) => each.owner === owner);
}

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
