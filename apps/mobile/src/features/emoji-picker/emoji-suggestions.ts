import type { CustomEmoji } from "@decentralized-convex/messages";
import { Platform } from "react-native";

import type { PickerItem } from "./emoji-catalog";
import { searchCustom } from "./custom-emoji";
import { emojiDataFrom, emojiVersionFor, searchEmoji } from "./emoji-catalog";
import emojiData from "./emoji-data.json";
import { useEmojiMemory } from "./emoji-store";

const DATA = emojiDataFrom(emojiData);
const MAX_VERSION = emojiVersionFor(Platform.OS, Platform.Version);
/** The most emoji a `:name` suggests. */
const MAX_SUGGESTIONS = 24;

/** Each name once: the first set to have it wins. */
function onceEach(items: readonly PickerItem[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.label)) return false;
    seen.add(item.label);
    return true;
  });
}

/**
 * The emoji a `:name` being typed could be: custom emoji first (names
 * that start with it before the rest), then Unicode's, in your skin tone.
 */
export function useEmojiSuggestions(
  query: string | null,
  custom: readonly CustomEmoji[],
) {
  const { tone } = useEmojiMemory();
  if (query === null) return [];
  function starts(item: PickerItem) {
    return item.label.startsWith(`:${query}`);
  }
  const named = onceEach(searchCustom([custom], query));
  const unicode = searchEmoji(DATA, query.replaceAll("_", " "), {
    maxVersion: MAX_VERSION,
    tone,
  });
  return [
    ...named.filter(starts),
    ...named.filter((item) => !starts(item)),
    ...unicode,
  ].slice(0, MAX_SUGGESTIONS);
}
