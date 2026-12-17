import type { CustomEmoji } from "@decentralized-convex/messages";
import type { RefObject } from "react";

import type { EditSession } from "./use-editing";
import type { PickerItem } from "~/features/emoji-picker/emoji-catalog";
import { rememberEmoji } from "~/features/emoji-picker/emoji-store";
import { useEmojiSuggestions } from "~/features/emoji-picker/emoji-suggestions";
import { useOpenEmojiPicker } from "~/features/emoji-picker/open-emoji-picker";
import { useCustomScope } from "~/features/emoji-picker/use-custom-emoji";
import { emojiQuery, insertEmoji, usedEmoji } from "./emoji-text";
import { inFieldEmoji } from "./field-emoji-support";
import { intoField } from "./field-emoji-text";

/** The custom emoji a conversation's messages can use, and its space. */
export interface ComposerEmoji {
  /** Yours, a channel's space's, then your other spaces'. */
  readonly offered: readonly CustomEmoji[];
  readonly space?: { readonly id: string; readonly name: string };
}

/**
 * Emoji in the message field: what a `:name` being typed could be, and
 * the emoji sheet, each putting what's picked where the cursor is.
 */
export function useEmojiEntry(
  draft: string,
  cursor: number,
  emoji: ComposerEmoji | undefined,
  field: {
    /** Shows `text` in the field with the cursor at `at`. */
    put: (text: string, at: number) => void;
    input: RefObject<{ focus: () => void } | null>;
  },
) {
  const { put, input } = field;
  const openPicker = useOpenEmojiPicker();
  /** A custom emoji's `:name:` as its character in the field. */
  function inField(picked: string) {
    return intoField(picked, inFieldEmoji(emoji?.offered));
  }
  const query = emojiQuery(draft, cursor);
  const suggested = useEmojiSuggestions(
    query?.query ?? null,
    emoji?.offered ?? [],
  );

  return {
    /** What the `:name` being typed could be; empty when none is. */
    suggested,
    /** Puts a suggestion in place of the `:name` being typed. */
    pick: (item: PickerItem) => {
      if (query === null) return;
      rememberEmoji(item.picked);
      const next = insertEmoji(
        draft,
        query.start,
        cursor,
        inField(item.picked.emoji),
      );
      put(next.text, next.cursor);
    },
    /** Opens the emoji sheet; what's picked goes in at the cursor. */
    open: () => {
      openPicker({
        chosen: [],
        onPick: (picked) => {
          const next = insertEmoji(
            draft,
            cursor,
            cursor,
            inField(picked.emoji),
          );
          put(next.text, next.cursor);
          input.current?.focus();
        },
        space: emoji?.space,
      });
    },
  };
}

/**
 * The custom emoji a conversation's messages can use (yours, a channel's
 * space's, then your other spaces'; the first of a name wins), and naming
 * the ones a message writes when it's sent or an edit is saved.
 */
export function useComposerEmoji(space: ComposerEmoji["space"]) {
  const custom = useCustomScope(space?.id);
  const offered = [
    ...custom.mine,
    ...custom.space,
    ...custom.others.flatMap(({ emoji }) => emoji ?? []),
  ];
  return {
    emoji: { offered, space } satisfies ComposerEmoji,
    /** The custom emoji `body` writes, for sending it. */
    usedIn: (body: string) => usedEmoji(body, offered),
    /** `edit`, saving the custom emoji its new text writes too. */
    editing: (edit: EditSession | undefined) =>
      edit && {
        ...edit,
        save: (text: string, mentions: Parameters<EditSession["save"]>[1]) =>
          edit.save(text, mentions, usedEmoji(text, offered)),
      },
  };
}
