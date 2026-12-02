import { useSyncExternalStore } from "react";

import {
  reportUploadEnd,
  reportUploadProgress,
} from "~/features/native-list/native";

// Upload progress changes many times a second, so it has its own store
// that only the progress ring reads, instead of re-rendering the list. The
// native list's corner pies hear it directly, by `pieId` (the item's local
// file, which the list knows it by).

const progress = new Map<string, number>();
const progressListeners = new Map<string, Set<() => void>>();

export function setUploadProgress(
  itemId: string,
  fraction: number,
  pieId?: string,
) {
  if (pieId !== undefined) reportUploadProgress(pieId, fraction);
  // Whole percents, so a fast upload doesn't redraw for every packet.
  const rounded = Math.round(fraction * 100) / 100;
  if (progress.get(itemId) === rounded) return;
  progress.set(itemId, rounded);
  for (const listener of progressListeners.get(itemId) ?? []) listener();
}

/** An item's upload ended, sent or not: its corner pie goes. */
export function endUploadProgress(pieId: string, sent: boolean) {
  reportUploadEnd(pieId, sent);
}

/** How much of an attachment has uploaded, from 0 to 1. */
export function useUploadProgress(itemId: string) {
  return useSyncExternalStore(
    (listener) => {
      const set = progressListeners.get(itemId) ?? new Set();
      set.add(listener);
      progressListeners.set(itemId, set);
      return () => set.delete(listener);
    },
    () => progress.get(itemId) ?? 0,
  );
}
