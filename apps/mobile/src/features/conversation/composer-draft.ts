import type { CustomEmoji } from "@decentralized-convex/messages";
import type { RefObject } from "react";
import type { TextInput } from "react-native";
import { useRef, useState } from "react";

import type { MentionCandidate } from "./mention-text";
import { readDraft, saveDraftText } from "./drafts";
import { cursorAfter, intoField, outOfField } from "./field-emoji-text";
import { useMentions } from "./use-mentions";

/** How long after a send the keyboard may still apply an autocorrection. */
const AUTOCORRECT_WINDOW_MS = 1000;

/**
 * What the composer reports of the field's changes. While editing, every
 * change reports an empty field: an edit isn't a new message on its way,
 * so it never shows as typing, and it stops any typing the draft started.
 */
export function reportedChanges(
  onChangeText: ((text: string, sent: boolean) => void) | undefined,
  editing: boolean,
) {
  if (!editing || onChangeText === undefined) return onChangeText;
  return (_text: string, sent: boolean) => onChangeText("", sent);
}

/**
 * The text being typed and who it @mentions, emptied by `sent`, and kept as
 * a draft on this device (see `drafts.ts`). A new `draftKey` (an edit's,
 * or back from one) shows that draft instead. Custom emoji (`offered`) are
 * a character each while in the field (`field-emoji-text.ts`), including
 * a `:name:` typed out in full; the draft keeps their names.
 */
export function useDraft(
  draftKey: string,
  input: RefObject<TextInput | null>,
  onChangeText: ((text: string, sent: boolean) => void) | undefined,
  {
    mentionable,
    offered,
  }: {
    mentionable: readonly MentionCandidate[] | undefined;
    offered: readonly CustomEmoji[];
  },
) {
  const [written, setDraft] = useState(() => ({
    text: intoField(readDraft(draftKey).text, offered),
    clear: 0,
  }));
  const { text: draft, clear } = written;
  const [shownKey, setShownKey] = useState(draftKey);
  if (shownKey !== draftKey) {
    setShownKey(draftKey);
    setDraft({ text: intoField(readDraft(draftKey).text, offered), clear });
  }
  // Emoji that load after the draft showed (or were typed out in full).
  const withEmoji = intoField(draft, offered);
  if (withEmoji !== draft) setDraft({ text: withEmoji, clear });
  const mention = useMentions(draft, mentionable, draftKey, input);
  /** When the field was last emptied by sending, until something is typed. */
  const sentAt = useRef<number | null>(null);

  function show(text: string, sent = false) {
    setDraft((current) => ({ text, clear: current.clear + (sent ? 1 : 0) }));
    saveDraftText(draftKey, outOfField(text));
    onChangeText?.(outOfField(text), sent);
  }

  function change(text: string, sent = false) {
    // Sending while iOS still offers an autocorrection for the last word
    // (tapping send rather than space) lets the keyboard apply it after the
    // field has cleared, putting that word back. Typing adds a letter at a
    // time, so a whole word landing in the empty field just after a send
    // is the keyboard's, and the field stays empty.
    if (
      sentAt.current !== null &&
      text.length > 1 &&
      Date.now() - sentAt.current < AUTOCORRECT_WINDOW_MS
    ) {
      input.current?.clear();
      return;
    }
    if (text !== "") sentAt.current = null;
    const converted = intoField(text, offered);
    show(mention.edited(converted), sent);
    // A `:name:` typed in full became its emoji's one character.
    if (converted !== text) mention.place(cursorAfter(draft, text, converted));
  }

  return {
    clear,
    change,
    draft,
    mention,
    pick: (person: MentionCandidate) => {
      const text = mention.pick(person);
      if (text !== null) show(text);
    },
    /** Shows `text` with the cursor at `at`, as when an emoji goes in. */
    put: (text: string, at: number) => {
      show(text);
      mention.place(at);
    },
    /** Empties the field, returning who the sent text mentions. */
    sent: (text: string) => {
      const mentions = mention.take(text);
      change("", true);
      sentAt.current = Date.now();
      return mentions;
    },
    /**
     * Who the saved edit mentions. The field then goes back to the draft
     * (a new `draftKey`), so it isn't emptied.
     */
    saved: (text: string) => mention.take(text),
  };
}
