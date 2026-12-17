import type { Infer } from "convex/values";
import { v } from "convex/values";

/**
 * A custom emoji, as a reaction or quick reaction names it: its ID (see
 * `customEmojiId`) and image. The reaction's `emoji` is its `:name:`,
 * which apps that don't know custom emoji show instead.
 */
export const customEmojiRef = v.object({ id: v.string(), url: v.string() });

export type CustomEmojiRef = Infer<typeof customEmojiRef>;

/**
 * A custom emoji a message's text uses, written `:name:` in its body.
 * Apps that know custom emoji draw its image there; others show the
 * `:name:`.
 */
export const messageEmoji = v.object({
  id: v.string(),
  name: v.string(),
  url: v.string(),
});

export type MessageEmoji = Infer<typeof messageEmoji>;

/** One emoji in an account's or a space's set. */
export const customEmoji = v.object({
  addedAt: v.number(),
  addedBy: v.string(),
  id: v.string(),
  name: v.string(),
  url: v.string(),
});

export type CustomEmoji = Infer<typeof customEmoji>;

/**
 * One emoji in an account's quick reactions, the row offered first when
 * reacting. An object, so custom emoji can name their image here too.
 */
export const quickReaction = v.object({
  custom: v.optional(customEmojiRef),
  emoji: v.string(),
});

export type QuickReaction = Infer<typeof quickReaction>;

/** The most quick reactions an account keeps. */
export const MAX_QUICK_REACTIONS = 40;
