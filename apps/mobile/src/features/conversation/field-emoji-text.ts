// Custom emoji in the message field, as one character each, so the cursor,
// selecting, and deleting treat one like any emoji. Each gets a character
// of Unicode's private use area for as long as the app runs; the native
// field draws it as the emoji's image (`FieldEmoji`). Text leaving the
// field (sent, saved as an edit, or kept as a draft) writes them as
// `:name:` again, and text coming in gets the characters back.

import type { CustomEmoji } from "@decentralized-convex/messages";

/** The private use area's first and last characters. */
const FIRST = 0xe000;
const LAST = 0xf8ff;

/** A custom emoji's `:name:` anywhere in text. */
const WRITTEN = /:([a-z0-9_]{2,32}):/gu;
const CHARACTER = /[-]/gu;

const characters = new Map<string, string>();
const emojiOf = new Map<string, CustomEmoji>();
let next = FIRST;

/** The character `emoji` is in the field, the same each time. */
export function fieldCharacter(emoji: CustomEmoji) {
  const known = characters.get(emoji.id);
  if (known !== undefined) return known;
  // Past the area's end (thousands of emoji), the name shows instead.
  if (next > LAST) return `:${emoji.name}:`;
  const character = String.fromCharCode(next);
  next += 1;
  characters.set(emoji.id, character);
  emojiOf.set(character, emoji);
  return character;
}

/**
 * `text` with each `:name:` of an `offered` emoji (the first of a name)
 * as its character, as when it comes into the field.
 */
export function intoField(text: string, offered: readonly CustomEmoji[]) {
  if (!text.includes(":") || offered.length === 0) return text;
  const byName = new Map<string, CustomEmoji>();
  for (const emoji of offered) {
    if (!byName.has(emoji.name)) byName.set(emoji.name, emoji);
  }
  return text.replace(WRITTEN, (written, name: string) => {
    const emoji = byName.get(name);
    return emoji === undefined ? written : fieldCharacter(emoji);
  });
}

/** `text` with each emoji's character written as its `:name:` again. */
export function outOfField(text: string) {
  return text.replace(CHARACTER, (character) => {
    const emoji = emojiOf.get(character);
    return emoji === undefined ? character : `:${emoji.name}:`;
  });
}

/** The characters `offered` are in the field, with their images. */
export function fieldEmoji(offered: readonly CustomEmoji[]) {
  return offered.map((emoji) => ({
    character: fieldCharacter(emoji),
    url: emoji.url,
  }));
}

/**
 * Where the cursor goes once `typed` (the field's text after `before`)
 * becomes `converted`: as far from the end as it was typed, just after
 * what changed. Android otherwise left it a character or more off.
 */
export function cursorAfter(before: string, typed: string, converted: string) {
  let same = 0;
  while (
    same < before.length &&
    same < typed.length &&
    before[before.length - 1 - same] === typed[typed.length - 1 - same]
  ) {
    same += 1;
  }
  return Math.max(0, converted.length - same);
}
