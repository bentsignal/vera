import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

// For now, while the composer's emoji button finds its place: where it
// sits, picked in the Developer section to try each in the real composer.

/**
 * Where the emoji button sits:
 * - `left`: in the field, at its left end, on the last line
 * - `leftTop`: in the field, at its left end, on the first line
 * - `right`: in the field, beside the send button, always with room kept
 * - `swap`: in the send button's place until there's something to send
 * - `outsideRight`: its own button, right of the field
 * - `outsideLeft`: its own button, beside the "+"
 * - `none`: no button, only typing `:`
 */
export const EMOJI_PLACES = [
  "left",
  "leftTop",
  "right",
  "swap",
  "outsideRight",
  "outsideLeft",
  "none",
] as const;

export type EmojiPlace = (typeof EMOJI_PLACES)[number];
const STORAGE_KEY = "vera.dev.emojiButtonPlace";

let current: EmojiPlace | undefined;
const listeners = new Set<() => void>();

function emojiPlace() {
  if (current === undefined) {
    const stored = SecureStore.getItem(STORAGE_KEY);
    current = EMOJI_PLACES.find((place) => place === stored) ?? "left";
  }
  return current;
}

export function setEmojiPlace(place: EmojiPlace) {
  current = place;
  SecureStore.setItem(STORAGE_KEY, place);
  for (const listener of listeners) listener();
}

export function useEmojiPlaceSetting() {
  return useSyncExternalStore((onChange) => {
    listeners.add(onChange);
    return () => listeners.delete(onChange);
  }, emojiPlace);
}

/** Where it sits, or undefined where it isn't `shown`. */
export function useEmojiPlace(shown: boolean) {
  const place = useEmojiPlaceSetting();
  return shown ? place : undefined;
}
