// What the emoji picker remembers: the emoji picked lately, newest first.

import type { EmojiData, Picked, PickerSection } from "./emoji-catalog";

/** The most emoji recently used keeps. */
export const MAX_RECENT = 24;

/** `recent` with `picked` first, once, keeping at most `MAX_RECENT`. */
export function withRecent(recent: readonly Picked[], picked: Picked) {
  const key = picked.emoji;
  return [picked, ...recent.filter((item) => item.emoji !== key)].slice(
    0,
    MAX_RECENT,
  );
}

function pickedFrom(emoji: unknown) {
  return typeof emoji === "string" && emoji.length > 0 ? [{ emoji }] : [];
}

/** Recently used emoji read back from storage, dropping anything else. */
export function storedRecent(stored: unknown) {
  if (!Array.isArray(stored)) return [];
  return stored
    .flatMap((item: unknown) =>
      typeof item === "object" && item !== null
        ? pickedFrom(Reflect.get(item, "emoji"))
        : [],
    )
    .slice(0, MAX_RECENT) satisfies Picked[];
}

/** Each emoji's name, its skin tones' included. */
function labels(data: EmojiData) {
  const found = new Map<string, string>();
  for (const { emoji } of data) {
    for (const [base, label, , , skins] of emoji) {
      found.set(base, label);
      for (const skin of skins ?? []) found.set(skin, label);
    }
  }
  return found;
}

/** The recently used section, or none before anything was picked. */
export function recentSection(data: EmojiData, recent: readonly Picked[]) {
  if (recent.length === 0) return [];
  const names = labels(data);
  return [
    {
      icon: { android: "schedule", ios: "clock" },
      items: recent.map((picked) => ({
        key: picked.emoji,
        kind: "unicode" as const,
        label: names.get(picked.emoji) ?? picked.emoji,
        picked,
      })),
      key: "recent",
      title: "Recently Used",
    },
  ] satisfies PickerSection[];
}
