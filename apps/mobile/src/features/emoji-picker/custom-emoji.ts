// Custom emoji in the app: one string for any emoji someone can react
// with, and which custom emoji are offered where. Plain functions, so
// they're tested on their own.

import type { CustomEmoji } from "@decentralized-convex/messages";
import {
  customEmojiOwner,
  customEmojiText,
  isSpaceOwner,
  validEmoji,
  validReactionEmoji,
} from "@decentralized-convex/messages";

import type { Picked, PickerItem, PickerSection } from "./emoji-catalog";
import { domainOf } from "../compose/people-match.ts";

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

/**
 * A reaction's `emojiToken`, checked again as it may come from another
 * PDS: a custom one that isn't well formed is its `:name:`, as apps that
 * don't know custom emoji show it, and one that isn't an emoji is null.
 */
export function shownToken({ custom, emoji }: Picked) {
  if (validReactionEmoji(emoji, custom)) {
    return custom === undefined ? emoji : emojiToken({ custom, emoji });
  }
  return validEmoji(emoji) ? emoji : null;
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

/** Where custom emoji are offered: who's reacting, and their spaces. */
export interface CustomScope {
  readonly self: string;
  /** Every space they're in, whose emoji they can use anywhere. */
  readonly spaces: ReadonlySet<string>;
  /**
   * The IDs of the emoji in those sets, once they've loaded: one that was
   * removed isn't offered.
   */
  readonly known?: ReadonlySet<string>;
}

/**
 * Whether to offer an emoji here: any Unicode emoji; a custom one if it's
 * the account's own or a space's it's in, and still in its set (none
 * while the sets load).
 */
export function offeredIn(picked: Picked, scope: CustomScope) {
  if (picked.custom === undefined) return true;
  const owner = customEmojiOwner(picked.custom.id);
  if (owner === null) return false;
  if (owner !== scope.self && !scope.spaces.has(owner)) return false;
  return scope.known?.has(picked.custom.id) ?? false;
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

/** A name typed in, as it's kept: lowercase, with `_` for spaces. */
export function typedName(text: string) {
  return text.toLowerCase().replace(/\s+/gu, "_");
}

/**
 * What's wrong with a typed custom emoji name (after `typedName`), or
 * undefined when it's fine or empty. Names are 2 to 32 lowercase letters,
 * digits, and `_` (`CUSTOM_EMOJI_NAME`). A character that isn't allowed
 * counts at once; the length only when `length` is set, so a name you've
 * only started typing isn't too short yet.
 */
export function nameProblem(name: string, { length = true } = {}) {
  if (name === "") return undefined;
  const bad = [...new Set(name.match(/[^a-z0-9_]/gu))].map(
    (each) => `“${each}”`,
  );
  if (bad.length > 0) {
    const shown =
      bad.length === 1
        ? bad[0]
        : `${bad.slice(0, -1).join(", ")} or ${bad.at(-1)}`;
    return `Names can't have ${shown}. Use letters, numbers, and _.`;
  }
  if (!length) return undefined;
  if (name.length < 2) return "Names need at least 2 characters.";
  if (name.length > 32) return "Names can be at most 32 characters.";
  return undefined;
}

/**
 * Whether `address`, a member, can add to a space's emoji. Any member may,
 * but the image goes in the media of the space's host, which takes uploads
 * only from its own accounts. A space's ID names its host
 * (`space:<domain>:<uuid>`).
 */
export function addsToSpaceEmoji(address: string, spaceId: string) {
  return spaceId.split(":")[1] === domainOf(address);
}
