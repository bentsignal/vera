// Custom emoji in a message's text: where its `:name:`s are, drawn as
// their images. Plain functions, so they're tested on their own.

import type { MessageEmoji } from "@decentralized-convex/messages";
import {
  CUSTOM_EMOJI_NAME,
  validCustomRef,
} from "@decentralized-convex/messages";

import type { Block } from "./contract.ts";

/** A piece of plain text: words, or a custom emoji's `:name:` and image. */
export interface EmojiPiece {
  readonly text: string;
  readonly imageUrl?: string;
}

/**
 * `text` split around the custom emoji it writes as `:name:`. One that
 * isn't well formed stays its `:name:`.
 */
export function emojiPieces(
  text: string,
  emoji: readonly MessageEmoji[] | undefined,
) {
  if (emoji === undefined || emoji.length === 0) return [{ text }];
  const urls = new Map(
    emoji
      .filter(
        (each) => CUSTOM_EMOJI_NAME.test(each.name) && validCustomRef(each),
      )
      .map(({ name, url }) => [`:${name}:`, url]),
  );
  const pieces = new Array<EmojiPiece>();
  let at = 0;
  for (const found of text.matchAll(/:[a-z0-9_]{2,32}:/gu)) {
    const url = urls.get(found[0]);
    if (url === undefined) continue;
    if (found.index > at) pieces.push({ text: text.slice(at, found.index) });
    pieces.push({ imageUrl: url, text: found[0] });
    at = found.index + found[0].length;
  }
  if (at < text.length || pieces.length === 0) {
    pieces.push({ text: text.slice(at) });
  }
  return pieces;
}

/**
 * `text` with each custom emoji it writes as one pictograph, so it counts
 * as one emoji when deciding whether to draw a message large.
 */
export function withEmojiAsOne(
  text: string,
  emoji: readonly MessageEmoji[] | undefined,
) {
  return emojiPieces(text, emoji)
    .map((piece) => (piece.imageUrl === undefined ? piece.text : "😀"))
    .join("");
}

/**
 * A text block for a binary that can't draw custom emoji in text: it shows
 * their `:name:`s, so a message of them isn't drawn large.
 */
export function withoutEmoji(block: Extract<Block, { type: "text" }>) {
  if (block.jumbo !== true || !block.spans.some((span) => span.imageUrl)) {
    return block;
  }
  return { ...block, jumbo: undefined };
}
