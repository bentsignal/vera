// Writes src/features/emoji-picker/emoji-data.json, the emoji the reaction
// picker offers, from emojibase-data (Unicode's emoji in CLDR's order, with
// English names and keywords). Run it after updating emojibase-data:
//
//   pnpm --filter @vera/mobile emoji-data

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import type { Emoji } from "emojibase";
import emoji from "emojibase-data/en/data.json" with { type: "json" };
import shortcodes from "emojibase-data/en/shortcodes/iamcal.json" with { type: "json" };

/** Unicode's groups the picker shows, in order; "component" is left out. */
const GROUPS = [
  [0, "smileys"],
  [1, "people"],
  [3, "nature"],
  [4, "food"],
  [5, "travel"],
  [6, "activities"],
  [7, "objects"],
  [8, "symbols"],
  [9, "flags"],
] as const;

/** One skin tone, all over: a single tone, or the same tone for everyone. */
function hasTone(skin: Emoji, tone: number) {
  return Array.isArray(skin.tone)
    ? skin.tone.every((each) => each === tone)
    : skin.tone === tone;
}

/** The five skin tones (light to dark) and the version they came in. */
function skinsOf({ skins }: Emoji) {
  if (skins === undefined) return undefined;
  const tones = [1, 2, 3, 4, 5].map((tone) =>
    skins.find((skin) => hasTone(skin, tone)),
  );
  const found = tones.filter((skin) => skin !== undefined);
  if (found.length < tones.length) return undefined;
  return {
    skins: found.map((skin) => skin.emoji),
    version: Math.max(...found.map((skin) => skin.version)),
  };
}

/** What else a search matches: keywords and Slack-style shortcodes. */
function keywords(source: Emoji) {
  const codes = shortcodes[source.hexcode] ?? [];
  const words = new Set([
    ...(source.tags ?? []),
    ...(typeof codes === "string" ? [codes] : codes),
  ]);
  words.delete(source.label);
  return [...words].join(" ").toLowerCase();
}

/** An emoji as the picker reads it (see `EmojiRow`). */
function rowOf(source: Emoji) {
  const skins = skinsOf(source);
  const row = [source.emoji, source.label, keywords(source), source.version];
  return skins === undefined ? row : [...row, skins.skins, skins.version];
}

const groups = GROUPS.map(([group, key]) => ({
  emoji: emoji
    .filter((source) => source.group === group)
    .toSorted((left, right) => (left.order ?? 0) - (right.order ?? 0))
    .map(rowOf),
  key,
}));

const out = new URL(
  "../src/features/emoji-picker/emoji-data.json",
  import.meta.url,
);
writeFileSync(out, JSON.stringify(groups));
// Formatted as `pnpm run format` expects, so it passes the format check.
execFileSync("prettier", ["--write", out.pathname], { stdio: "inherit" });
const count = groups.reduce((total, group) => total + group.emoji.length, 0);
console.log(`Wrote ${String(count)} emoji to ${out.pathname}`);
