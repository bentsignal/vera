// The emoji the reaction picker offers (emoji-data.json, written by
// scripts/emoji-data.ts), in sections, and searching them. Only emoji this
// device can draw are offered (see `emojiVersionFor`).

import type { CustomEmojiRef } from "@decentralized-convex/messages";
import type { SymbolViewProps } from "expo-symbols";

/**
 * One emoji: itself, its name, keywords, the Emoji version it came in,
 * and, when it takes a skin tone, its five tones and their version.
 */
export type EmojiRow =
  | readonly [emoji: string, label: string, keywords: string, version: number]
  | readonly [
      emoji: string,
      label: string,
      keywords: string,
      version: number,
      skins: readonly string[],
      skinsVersion: number,
    ];

/** Unicode's emoji groups, as emoji-data.json lists them. */
export type EmojiData = readonly {
  readonly key: string;
  readonly emoji: readonly EmojiRow[];
}[];

/** 0 for the default (yellow) emoji, 1–5 for light to dark skin tones. */
export type SkinTone = 0 | 1 | 2 | 3 | 4 | 5;
export const SKIN_TONES = [0, 1, 2, 3, 4, 5] as const satisfies SkinTone[];

/**
 * What was picked: an emoji, or a custom emoji's `:name:` with its ID and
 * image (`custom`). Two picks with the same `emojiToken` are the same.
 */
export interface Picked {
  readonly emoji: string;
  readonly custom?: CustomEmojiRef;
}

/** One thing to pick in the picker: an emoji, or a custom emoji's image. */
export interface PickerItem {
  readonly kind: "custom" | "unicode";
  /** Unique across the picker; what recently used remembers it by. */
  readonly key: string;
  readonly label: string;
  readonly picked: Picked;
}

/** A titled run of items, with the icon of its button in the section bar. */
export interface PickerSection {
  readonly key: string;
  readonly title: string;
  readonly icon: SymbolViewProps["name"];
  /** Ends with a cell that adds a custom emoji, and shows even when empty. */
  readonly addable?: boolean;
  /**
   * Sections of one group (your other spaces) share one button in the
   * section bar, the first one's, titled with the group.
   */
  readonly group?: string;
  readonly items: readonly PickerItem[];
}

/** The title and section bar icon of each of Unicode's groups. */
const GROUPS = new Map<string, Pick<PickerSection, "icon" | "title">>([
  [
    "smileys",
    {
      icon: { android: "mood", ios: "face.smiling" },
      title: "Smileys & Emotion",
    },
  ],
  [
    "people",
    {
      icon: { android: "front_hand", ios: "hand.raised" },
      title: "People & Body",
    },
  ],
  [
    "nature",
    { icon: { android: "pets", ios: "pawprint" }, title: "Animals & Nature" },
  ],
  [
    "food",
    {
      icon: { android: "restaurant", ios: "fork.knife" },
      title: "Food & Drink",
    },
  ],
  [
    "travel",
    {
      icon: { android: "directions_car", ios: "car" },
      title: "Travel & Places",
    },
  ],
  [
    "activities",
    {
      icon: { android: "sports_soccer", ios: "soccerball" },
      title: "Activities",
    },
  ],
  [
    "objects",
    { icon: { android: "lightbulb", ios: "lightbulb" }, title: "Objects" },
  ],
  [
    "symbols",
    { icon: { android: "emoji_symbols", ios: "heart" }, title: "Symbols" },
  ],
  ["flags", { icon: { android: "flag", ios: "flag" }, title: "Flags" }],
]);

function isStrings(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) && value.every((each) => typeof each === "string")
  );
}

function rowFrom(value: unknown) {
  if (!Array.isArray(value)) return [];
  const [emoji, label, keywords, version, skins, skinsVersion] = value.map(
    (field: unknown) => field,
  );
  if (
    typeof emoji !== "string" ||
    typeof label !== "string" ||
    typeof keywords !== "string" ||
    typeof version !== "number"
  ) {
    return [];
  }
  const row = [emoji, label, keywords, version] as const;
  return [
    isStrings(skins) && typeof skinsVersion === "number"
      ? ([...row, skins, skinsVersion] as const)
      : row,
  ] satisfies EmojiRow[];
}

function groupFrom(key: unknown, emoji: unknown) {
  if (typeof key !== "string" || !Array.isArray(emoji)) return [];
  return [{ emoji: emoji.flatMap(rowFrom), key }];
}

/** emoji-data.json, checked as it's read. */
export function emojiDataFrom(json: unknown) {
  if (!Array.isArray(json)) return [];
  return json.flatMap((group: unknown) =>
    typeof group === "object" && group !== null
      ? groupFrom(Reflect.get(group, "key"), Reflect.get(group, "emoji"))
      : [],
  ) satisfies EmojiData;
}

/**
 * The newest Emoji version each OS release draws. Newer emoji would show
 * as empty boxes, so the picker leaves them out. Apple adds each year's
 * emoji in its x.4 release; add a line when one ships.
 */
const IOS_EMOJI = [
  [26.4, 17],
  [18.4, 16],
  [17.4, 15.1],
  [16.4, 15],
  [15.4, 14],
] as const;

/** The same for Android, by API level. */
const ANDROID_EMOJI = [
  [37, 17],
  [36, 16],
  [35, 15.1],
  [34, 15],
  [33, 14],
  [31, 13.1],
  [30, 13],
] as const;

/** Every phone Vera runs on draws these. */
const BASELINE_EMOJI = 12.1;

/** The newest Emoji version an OS release draws. */
export function emojiVersionFor(os: string, version: number | string) {
  const release = Number.parseFloat(String(version));
  const table = os === "ios" ? IOS_EMOJI : ANDROID_EMOJI;
  return table.find(([from]) => release >= from)?.[1] ?? BASELINE_EMOJI;
}

/** Which emoji to offer, and in which skin tone. */
export interface CatalogOptions {
  /** The newest Emoji version the device draws (`emojiVersionFor`). */
  readonly maxVersion: number;
  readonly tone: SkinTone;
}

function itemOf(row: EmojiRow, { maxVersion, tone }: CatalogOptions) {
  const [base, label, , , skins, skinsVersion] = row;
  const toned =
    tone > 0 && skins !== undefined && (skinsVersion ?? 0) <= maxVersion
      ? (skins[tone - 1] ?? base)
      : base;
  return {
    key: toned,
    kind: "unicode",
    label,
    picked: { emoji: toned },
  } satisfies PickerItem;
}

function shown(row: EmojiRow, maxVersion: number) {
  return row[3] <= maxVersion;
}

/** Unicode's emoji, group by group. */
export function unicodeSections(data: EmojiData, options: CatalogOptions) {
  return data.flatMap(({ emoji, key }) => {
    const group = GROUPS.get(key);
    if (group === undefined) return [];
    return [
      {
        ...group,
        items: emoji
          .filter((row) => shown(row, options.maxVersion))
          .map((row) => itemOf(row, options)),
        key,
      } satisfies PickerSection,
    ];
  });
}

/** The words of `text`, lowercase. */
function wordsOf(text: string) {
  return text
    .toLowerCase()
    .split(/[\s:_,.-]+/u)
    .filter(Boolean);
}

/** Every query word starts one of the words. */
function matches(query: readonly string[], words: readonly string[]) {
  return query.every((part) => words.some((word) => word.startsWith(part)));
}

const typedIndexes = new WeakMap<EmojiData, Map<string, EmojiRow>>();

/** Every emoji and its skin tones, to find one typed in. */
function typedIndex(data: EmojiData) {
  const cached = typedIndexes.get(data);
  if (cached !== undefined) return cached;
  const index = new Map<string, EmojiRow>();
  for (const { emoji } of data) {
    for (const row of emoji) {
      index.set(row[0], row);
      for (const skin of row[4] ?? []) index.set(skin, row);
    }
  }
  typedIndexes.set(data, index);
  return index;
}

/**
 * The emoji a search finds: those whose name has a word starting with
 * each word typed first, then those found by their keywords, each in the
 * picker's order. An emoji typed or pasted in finds itself.
 */
export function searchEmoji(
  data: EmojiData,
  text: string,
  options: CatalogOptions,
) {
  const query = wordsOf(text);
  if (query.length === 0) return [];
  const typed = typedIndex(data).get(text.trim());
  if (typed !== undefined && shown(typed, options.maxVersion)) {
    return [itemOf(typed, options)];
  }
  const byName = new Array<PickerItem>();
  const byKeyword = new Array<PickerItem>();
  for (const { emoji } of data) {
    for (const row of emoji) {
      if (!shown(row, options.maxVersion)) continue;
      const [, label, keywords] = row;
      if (matches(query, wordsOf(label))) byName.push(itemOf(row, options));
      else if (matches(query, wordsOf(`${label} ${keywords}`))) {
        byKeyword.push(itemOf(row, options));
      }
    }
  }
  return [...byName, ...byKeyword];
}
