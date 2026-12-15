import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

import type { Picked, SkinTone } from "./emoji-catalog";
import { SKIN_TONES } from "./emoji-catalog";
import { storedRecent, withRecent } from "./recent-emoji";

// The emoji picker's memory, on this device only: what was picked lately
// and the skin tone chosen.

const STORAGE_KEY = "vera.emoji";

interface EmojiMemory {
  readonly recent: readonly Picked[];
  readonly tone: SkinTone;
}

const NOTHING = { recent: [], tone: 0 } satisfies EmojiMemory;

function toneFrom(stored: unknown) {
  return SKIN_TONES.find((each) => each === stored) ?? 0;
}

function fromStored(stored: unknown) {
  if (typeof stored !== "object" || stored === null) return NOTHING;
  return {
    recent: storedRecent(Reflect.get(stored, "recent")),
    tone: toneFrom(Reflect.get(stored, "tone")),
  } satisfies EmojiMemory;
}

function load() {
  try {
    return fromStored(JSON.parse(SecureStore.getItem(STORAGE_KEY) ?? "{}"));
  } catch {
    return NOTHING;
  }
}

let current: EmojiMemory | undefined;
const listeners = new Set<() => void>();

function memory() {
  current ??= load();
  return current;
}

function save(next: EmojiMemory) {
  current = next;
  SecureStore.setItem(STORAGE_KEY, JSON.stringify(next));
  for (const listener of listeners) listener();
}

/** Puts an emoji first in recently used. */
export function rememberEmoji(picked: Picked) {
  save({ ...memory(), recent: withRecent(memory().recent, picked) });
}

export function setSkinTone(tone: SkinTone) {
  save({ ...memory(), tone });
}

export function useEmojiMemory() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, memory);
}
