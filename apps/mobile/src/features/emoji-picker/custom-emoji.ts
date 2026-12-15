// Custom emoji in the app: one string for any emoji someone can react
// with, and which custom emoji are offered where. Plain functions, so
// they're tested on their own.

import type { CustomEmoji } from "@decentralized-convex/messages";
import {
  customEmojiName,
  customEmojiOwner,
  customEmojiText,
  isSpaceOwner,
} from "@decentralized-convex/messages";

import type { Picked, PickerItem, PickerSection } from "./emoji-catalog";

// Never in an emoji, a name, an ID, or an image address (the PDS turns
// away addresses with whitespace), and not a space, which reaction keys
// split on (reaction-toggles.ts).
const SEPARATOR = "\t";

/**
 * One string for an emoji someone reacts with, the same for every
 * reaction with it: the emoji itself, or a custom emoji's `:name:`, ID,
 * and image. The app keys reactions, quick reactions, and recently used
 * emoji by it, and `pickedOf` reads it back.
 */
export function emojiToken({ custom, emoji }: Picked) {
  return custom === undefined
    ? emoji
    : [emoji, custom.id, custom.url].join(SEPARATOR);
}

/** The emoji an `emojiToken` stands for. */
export function pickedOf(token: string) {
  const [emoji = "", id, url] = token.split(SEPARATOR);
  return (
    id === undefined || url === undefined
      ? { emoji }
      : { custom: { id, url }, emoji }
  ) satisfies Picked;
}

/** What to call an emoji in words: itself, or `:name:`. */
export function emojiLabel(token: string) {
  return pickedOf(token).emoji;
}

/** A custom emoji's image, or undefined for any other emoji. */
export function customImage(token: string) {
  return pickedOf(token).custom?.url;
}

/** One emoji of a set, as picked. */
export function pickedCustom({ id, name, url }: CustomEmoji) {
  return {
    custom: { id, url },
    emoji: customEmojiText(name),
  } satisfies Picked;
}

/** Where custom emoji are offered: who's reacting, and in which space. */
export interface CustomScope {
  readonly self: string;
  /** The conversation's space, for a channel. */
  readonly spaceId?: string;
  /**
   * The IDs of the emoji in those sets, once they've loaded: one that was
   * removed isn't offered.
   */
  readonly known?: ReadonlySet<string>;
}

/**
 * Whether to offer an emoji here: any Unicode emoji; a custom one if it's
 * the reacting account's own, or the space's in its channels, and still
 * in its set.
 */
export function offeredIn(picked: Picked, scope: CustomScope) {
  if (picked.custom === undefined) return true;
  const owner = customEmojiOwner(picked.custom.id);
  if (owner !== scope.self && owner !== scope.spaceId) return false;
  return scope.known?.has(picked.custom.id) ?? true;
}

function itemOf(emoji: CustomEmoji) {
  const picked = pickedCustom(emoji);
  return {
    key: emojiToken(picked),
    kind: "custom",
    label: picked.emoji,
    picked,
  } satisfies PickerItem;
}

/**
 * A set of custom emoji as a section of the picker, or none if it's empty
 * and nothing can be added to it here (`addable`).
 */
export function customSection(
  key: string,
  title: string,
  emoji: readonly CustomEmoji[],
  addable = false,
) {
  if (emoji.length === 0 && !addable) return [];
  return [
    {
      icon: isSpaceOwner(key)
        ? { android: "workspaces", ios: "square.grid.2x2" }
        : { android: "account_circle", ios: "person.crop.circle" },
      ...(addable ? { addable } : {}),
      items: emoji.map(itemOf),
      key,
      title,
    },
  ] satisfies PickerSection[];
}

/** The custom emoji whose name has every typed word in it. */
export function searchCustom(
  sets: readonly (readonly CustomEmoji[])[],
  text: string,
) {
  const words = text
    .toLowerCase()
    .split(/[\s:_]+/u)
    .filter(Boolean);
  if (words.length === 0) return [];
  return sets
    .flat()
    .filter(({ name }) => words.every((word) => name.includes(word)))
    .map(itemOf);
}

/**
 * A name for an emoji from its image's file name: lowercase, with `_` for
 * anything else, trimmed to the longest a name may be. Empty if nothing
 * is left.
 */
export function suggestedName(fileName: string) {
  const name = fileName
    .replace(/\.[^.]*$/u, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/gu, "_")
    .replace(/^_+|_+$/gu, "")
    .slice(0, 32);
  return customEmojiName(`:${name}:`) === null ? "" : name;
}

/** A name typed in, as it's kept: lowercase, with `_` for spaces. */
export function typedName(text: string) {
  return text.toLowerCase().replace(/\s+/gu, "_");
}
