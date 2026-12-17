import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

import { env } from "~/env";

// For now, while Shawn picks how far the composer's emoji button sits from
// the send button: five gaps, picked in the Developer section or from a
// strip over the composer.

/** Points between the emoji button's tap area and the send button's. */
export const EMOJI_GAPS = [2, 6, 10, 14, 18] as const;

export type EmojiGap = (typeof EMOJI_GAPS)[number];
const GAP_KEY = "vera.dev.emojiGap";
const PICKER_KEY = "vera.dev.emojiGapPicker";

let gap: EmojiGap | undefined;
let picker: boolean | undefined;
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

function changed() {
  for (const listener of listeners) listener();
}

function currentGap() {
  if (gap === undefined) {
    const stored = Number(SecureStore.getItem(GAP_KEY));
    gap = EMOJI_GAPS.find((each) => each === stored) ?? EMOJI_GAPS[0];
  }
  return gap;
}

function pickerShown() {
  picker ??= SecureStore.getItem(PICKER_KEY) !== "off";
  return env.devTools && picker;
}

export function setEmojiGap(next: EmojiGap) {
  gap = next;
  SecureStore.setItem(GAP_KEY, String(next));
  changed();
}

export function setEmojiGapPicker(shown: boolean) {
  picker = shown;
  SecureStore.setItem(PICKER_KEY, shown ? "on" : "off");
  changed();
}

export function useEmojiGap() {
  return useSyncExternalStore(subscribe, currentGap);
}

/** Whether the strip over the composer shows (development builds only). */
export function useEmojiGapPicker() {
  return useSyncExternalStore(subscribe, pickerShown);
}
