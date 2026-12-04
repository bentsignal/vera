import { useSyncExternalStore } from "react";

import type { IncomingItem } from "./incoming-media";

// What's on its way into each draft's composer (incoming-media.ts), by
// draft key, so the field above the text can show it.

const NONE = new Array<IncomingItem>();
let byDraft = new Map<string, readonly IncomingItem[]>();
const cancels = new Map<string, () => void>();
const listeners = new Set<() => void>();

function set(key: string, items: readonly IncomingItem[]) {
  byDraft = new Map(byDraft).set(key, items);
  for (const listener of listeners) listener();
}

export function incomingFor(key: string) {
  return byDraft.get(key) ?? NONE;
}

/** Items picked for `key`'s draft, with how to stop each one. */
export function addIncoming(
  key: string,
  items: readonly IncomingItem[],
  cancel: (id: string) => void,
) {
  for (const item of items) cancels.set(item.id, () => cancel(item.id));
  set(key, [...incomingFor(key), ...items]);
}

export function setIncomingProgress(
  key: string,
  id: string,
  progress: number | null,
) {
  set(
    key,
    incomingFor(key).map((item) =>
      item.id === id ? { ...item, progress } : item,
    ),
  );
}

/** Forgets an item that arrived, or was turned away. */
export function removeIncoming(key: string, id: string) {
  cancels.delete(id);
  set(
    key,
    incomingFor(key).filter((item) => item.id !== id),
  );
}

/** Stops an item on its way, and forgets it. */
export function cancelIncoming(key: string, id: string) {
  cancels.get(id)?.();
  removeIncoming(key, id);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** What's on its way into `key`'s draft. */
export function useIncoming(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => incomingFor(key),
    () => incomingFor(key),
  );
}
