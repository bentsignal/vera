// Custom emoji: names, IDs, and limits, as plain functions apps share
// with the PDS (see customEmoji.ts).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A custom emoji's name: lowercase letters, digits, and `_`. */
export const CUSTOM_EMOJI_NAME = /^[a-z0-9_]{2,32}$/;

/** The most custom emoji one account keeps. */
export const MAX_ACCOUNT_EMOJI = 50;
/** The most custom emoji one space keeps. */
export const MAX_SPACE_EMOJI = 100;
/** The longest image address a custom emoji takes. */
export const MAX_EMOJI_URL_LENGTH = 2048;

/**
 * The ID of a custom emoji: whose it is (an account's address or a
 * space's ID), then a random UUID, so apps can make one before the PDS
 * answers and anyone can tell whose set it's from.
 */
export function customEmojiId(owner: string, uuid: string) {
  return `${owner}/${uuid}`;
}

/** Whose a custom emoji is: an account's address or a space's ID. */
export function customEmojiOwner(id: string) {
  const slash = id.lastIndexOf("/");
  const owner = id.slice(0, slash);
  return slash > 0 && UUID.test(id.slice(slash + 1)) ? owner : null;
}

/** Whether a custom emoji's owner is a space (or else an account). */
export function isSpaceOwner(owner: string) {
  return owner.startsWith("space:");
}

/** How a custom emoji is written in text: `:name:`. */
export function customEmojiText(name: string) {
  return `:${name}:`;
}

/** The name in `:name:`, or null. */
export function customEmojiName(text: string) {
  const name = /^:(.*):$/.exec(text)?.[1];
  return name !== undefined && CUSTOM_EMOJI_NAME.test(name) ? name : null;
}

/** Whitespace or a control character, which no emoji, ID, or address has. */
const UNSAFE = /[\s\p{Cc}]/u;

/** An https address without whitespace, as a custom emoji's image. */
export function validEmojiUrl(url: string) {
  if (url.length > MAX_EMOJI_URL_LENGTH || UNSAFE.test(url)) return false;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

/** The most custom emoji one message's text names. */
export const MAX_MESSAGE_EMOJI = 30;

/**
 * The custom emoji a message keeps: properly named ones its body writes
 * as `:name:`, once each, and none past `MAX_MESSAGE_EMOJI`. Undefined
 * when none are left. Like a reaction's, any custom emoji may be used: the
 * app offers only the ones that belong.
 */
export function messageEmojiIn<
  Emoji extends { id: string; name: string; url: string },
>(body: string, emoji: readonly Emoji[] | undefined) {
  if (emoji === undefined) return undefined;
  const seen = new Set<string>();
  const kept = emoji.filter((each) => {
    if (seen.has(each.name) || !CUSTOM_EMOJI_NAME.test(each.name)) {
      return false;
    }
    seen.add(each.name);
    return body.includes(customEmojiText(each.name)) && validCustomRef(each);
  });
  const capped = kept.slice(0, MAX_MESSAGE_EMOJI);
  return capped.length > 0 ? capped : undefined;
}

/** Whether a reaction's `custom` names a custom emoji properly. */
export function validCustomRef(custom: { id: string; url: string }) {
  const owner = customEmojiOwner(custom.id);
  return (
    owner !== null &&
    owner.length <= 320 &&
    !UNSAFE.test(owner) &&
    validEmojiUrl(custom.url)
  );
}

/** The longest emoji a reaction takes. */
const MAX_EMOJI_LENGTH = 16;

/** What a reaction may be: up to `MAX_EMOJI_LENGTH`, without whitespace. */
export function validEmoji(emoji: string) {
  return (
    emoji.length > 0 && emoji.length <= MAX_EMOJI_LENGTH && !UNSAFE.test(emoji)
  );
}

/**
 * A reaction's emoji: any emoji, or with `custom`, a custom emoji's
 * `:name:`. The PDS checks its shape, not whose emoji it is or where it
 * may be used: it speaks for the reacting account, as it does for any
 * emoji, and apps offer custom emoji only where they belong.
 */
export function validReactionEmoji(
  emoji: string,
  custom: { id: string; url: string } | undefined,
) {
  return custom === undefined
    ? validEmoji(emoji)
    : customEmojiName(emoji) !== null && validCustomRef(custom);
}

/**
 * Whether an image address is under one of `bases`: the addresses a PDS
 * keeps its own uploads at (such as `https://media.example/prod/`). Its
 * host checks a custom emoji's image against them when one is added.
 */
export function emojiImageUnder(url: string, bases: readonly string[]) {
  if (!validEmojiUrl(url)) return false;
  const parsed = new URL(url);
  if (parsed.username !== "" || parsed.password !== "") return false;
  const at = `${parsed.origin}${parsed.pathname}`;
  return bases.some((base) => base.endsWith("/") && at.startsWith(base));
}
