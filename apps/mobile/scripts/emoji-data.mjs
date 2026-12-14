// Writes src/features/emoji-picker/emoji-data.json, the emoji the reaction
// picker offers, from emojibase-data (Unicode's emoji in CLDR's order, with
// English names and keywords). To move to a newer Unicode release, raise
// VERSION and run, from apps/mobile:
//
//   node scripts/emoji-data.mjs
//
// It downloads the package rather than depending on it: adding a
// dependency rewrites the lockfile, which changes the app's native
// fingerprint.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const VERSION = "18.0.0";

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
];

const scratch = mkdtempSync(join(tmpdir(), "emojibase-"));
execFileSync(
  "npm",
  ["pack", `emojibase-data@${VERSION}`, "--pack-destination", scratch],
  { stdio: "ignore" },
);
execFileSync("tar", [
  "-xzf",
  join(scratch, `emojibase-data-${VERSION}.tgz`),
  "-C",
  scratch,
]);
function read(path) {
  return JSON.parse(readFileSync(join(scratch, "package", path), "utf8"));
}
const emoji = read("en/data.json");
const shortcodes = read("en/shortcodes/iamcal.json");
rmSync(scratch, { force: true, recursive: true });

/** One skin tone, all over: a single tone, or the same tone for everyone. */
function hasTone(skin, tone) {
  return Array.isArray(skin.tone)
    ? skin.tone.every((each) => each === tone)
    : skin.tone === tone;
}

/** The five skin tones (light to dark) and the version they came in. */
function skinsOf({ skins }) {
  if (skins === undefined) return undefined;
  const tones = [1, 2, 3, 4, 5].map((tone) =>
    skins.find((skin) => hasTone(skin, tone)),
  );
  if (tones.some((skin) => skin === undefined)) return undefined;
  return {
    skins: tones.map((skin) => skin.emoji),
    version: Math.max(...tones.map((skin) => skin.version)),
  };
}

/** What else a search matches: keywords and Slack-style shortcodes. */
function keywords(source) {
  const codes = shortcodes[source.hexcode] ?? [];
  const words = new Set([
    ...(source.tags ?? []),
    ...(typeof codes === "string" ? [codes] : codes),
  ]);
  words.delete(source.label);
  return [...words].join(" ").toLowerCase();
}

/** An emoji as the picker reads it (see `EmojiRow`). */
function rowOf(source) {
  const skins = skinsOf(source);
  const row = [source.emoji, source.label, keywords(source), source.version];
  return skins === undefined ? row : [...row, skins.skins, skins.version];
}

const groups = GROUPS.map(([group, key]) => ({
  emoji: emoji
    .filter((source) => source.group === group)
    .toSorted((left, right) => left.order - right.order)
    .map(rowOf),
  key,
}));

const out = new URL(
  "../src/features/emoji-picker/emoji-data.json",
  import.meta.url,
);
writeFileSync(out, JSON.stringify(groups));
// Formatted as `pnpm run format` expects, so it passes the format check.
execFileSync("npx", ["prettier", "--write", out.pathname], {
  stdio: "ignore",
});
const count = groups.reduce((total, group) => total + group.emoji.length, 0);
console.log(`Wrote ${String(count)} emoji to ${out.pathname}`);
