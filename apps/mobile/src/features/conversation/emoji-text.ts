// Emoji in a message's text: the `:name` being typed at the cursor, putting
// an emoji in its place, and which custom emoji a message uses. Plain
// functions, so they're tested on their own.

import type { CustomEmoji } from "@decentralized-convex/messages";
import { messageEmojiIn } from "@decentralized-convex/messages";

/** At least this many letters after the `:` before suggesting emoji. */
const MIN_QUERY = 2;

/**
 * A `:name` written at the start, after a space, or after a custom emoji
 * (a private use character in the field), up to the cursor.
 */
const TYPED = /(?:^|[\s\uE000-\uF8FF]):([a-z0-9_+-]+)$/u;

/** A custom emoji's `:name:` anywhere in text. */
const WRITTEN = /:([a-z0-9_]{2,32}):/gu;

/**
 * The `:name` being typed just before `cursor`: where its `:` is, and the
 * letters after it. Null when there isn't one, or it's too short to
 * suggest from.
 */
export function emojiQuery(text: string, cursor: number) {
  const before = text.slice(0, cursor).toLowerCase();
  const query = TYPED.exec(before)?.[1];
  if (query === undefined || query.length < MIN_QUERY) return null;
  return { query, start: cursor - query.length - 1 };
}

/**
 * `text` with `emoji` (an emoji, or a custom emoji's `:name:`) in place of
 * `start` up to `end`, and a space after it unless one is there already;
 * the cursor goes after that.
 */
export function insertEmoji(
  text: string,
  start: number,
  end: number,
  emoji: string,
) {
  const after = text.slice(end);
  const spaced = after.startsWith(" ") ? emoji : `${emoji} `;
  const next = text.slice(0, start) + spaced + after;
  const cursor = start + spaced.length + (spaced === emoji ? 1 : 0);
  return { cursor: Math.min(cursor, next.length), text: next };
}

/**
 * The custom emoji `body` writes as `:name:`, from `offered` (the first
 * of a name wins), as a message names them. Undefined when it uses none.
 */
export function usedEmoji(body: string, offered: readonly CustomEmoji[]) {
  const byName = new Map<string, CustomEmoji>();
  for (const emoji of offered) {
    if (!byName.has(emoji.name)) byName.set(emoji.name, emoji);
  }
  const used = new Array<{ id: string; name: string; url: string }>();
  for (const [, name] of body.matchAll(WRITTEN)) {
    const emoji = name === undefined ? undefined : byName.get(name);
    if (emoji === undefined) continue;
    byName.delete(emoji.name);
    used.push({ id: emoji.id, name: emoji.name, url: emoji.url });
  }
  return messageEmojiIn(body, used);
}
