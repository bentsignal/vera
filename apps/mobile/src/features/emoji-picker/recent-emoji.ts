// What the emoji picker remembers: the emoji picked lately, newest first.

import type { EmojiData, Picked, PickerSection } from "./emoji-catalog";
import { emojiToken } from "./custom-emoji.ts";

/** The most emoji recently used keeps. */
export const MAX_RECENT = 24;

/** `recent` with `picked` first, once, keeping at most `MAX_RECENT`. */
export function withRecent(recent: readonly Picked[], picked: Picked) {
  const key = emojiToken(picked);
  return [picked, ...recent.filter((item) => emojiToken(item) !== key)].slice(
    0,
    MAX_RECENT,
  );
}

/** A custom emoji's ID and image as stored, if it's one. */
function customFrom(custom: unknown) {
  if (typeof custom !== "object" || custom === null) return undefined;
  if (!("id" in custom) || !("url" in custom)) return undefined;
  const { id, url } = custom;
  return typeof id === "string" && typeof url === "string"
    ? { id, url }
    : undefined;
}

function pickedFrom(emoji: unknown, custom: unknown) {
  if (typeof emoji !== "string" || emoji.length === 0) return [];
  const image = customFrom(custom);
  return [
    (image === undefined
      ? { emoji }
      : { custom: image, emoji }) satisfies Picked,
  ];
}

/** Recently used emoji read back from storage, dropping anything else. */
export function storedRecent(stored: unknown) {
  if (!Array.isArray(stored)) return [];
  return stored
    .flatMap((item: unknown) =>
      typeof item === "object" && item !== null
        ? pickedFrom(Reflect.get(item, "emoji"), Reflect.get(item, "custom"))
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

/**
 * The recently used section, or none before anything was picked. Custom
 * emoji not `offered` here are left out.
 */
export function recentSection(
  data: EmojiData,
  recent: readonly Picked[],
  offered: (picked: Picked) => boolean = () => true,
) {
  const shown = recent.filter(offered);
  if (shown.length === 0) return [];
  const names = labels(data);
  return [
    {
      icon: { android: "schedule", ios: "clock" },
      items: shown.map((picked) => ({
        key: emojiToken(picked),
        kind: picked.custom === undefined ? "unicode" : "custom",
        label: names.get(picked.emoji) ?? picked.emoji,
        picked,
      })),
      key: "recent",
      title: "Recently Used",
    },
  ] satisfies PickerSection[];
}
