import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

import type { PinScope } from "./pins";

// Which lists of pins are put away on spaces' pages, on this device only.

const STORAGE_KEY = "vera.collapsed-pins";

function storedKeys(stored: unknown) {
  if (!Array.isArray(stored)) return [];
  return stored.filter((each) => typeof each === "string");
}

function load() {
  try {
    return storedKeys(JSON.parse(SecureStore.getItem(STORAGE_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

let current: readonly string[] | undefined;
const listeners = new Set<() => void>();

function collapsed() {
  current ??= load();
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function save(next: readonly string[]) {
  current = next;
  SecureStore.setItem(STORAGE_KEY, JSON.stringify(next));
  for (const listener of listeners) listener();
}

/** Whether a space's list of pins shows its channels, and a way to switch. */
export function usePinsExpanded(spaceId: string, scope: PinScope) {
  const key = `${scope}:${spaceId}`;
  const expanded = !useSyncExternalStore(subscribe, collapsed).includes(key);
  function toggle() {
    const others = collapsed().filter((each) => each !== key);
    save(expanded ? [...others, key] : others);
  }
  return { expanded, toggle };
}
