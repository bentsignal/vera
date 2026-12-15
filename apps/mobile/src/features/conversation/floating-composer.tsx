import type { Ref } from "react";
import { useRef, useState } from "react";
import { Alert } from "react-native";

import type { ComposerHandle } from "./composer";
import type { ComposerReport } from "./composer-height";
import type { MentionCandidate } from "./mention-text";
import type { ReplyingTo } from "./reply-bar";
import type { EditSession } from "./use-editing";
import type {
  AttachmentSource,
  StagedFile,
} from "~/features/messaging/attachments";
import type { OutgoingDraft } from "~/features/messaging/outbox";
import type { PastedImage } from "~/lib/paste-images";
import { useAccount } from "~/features/messaging/account";
import {
  MAX_ATTACHMENTS,
  pickAttachments,
  stagePasted,
} from "~/features/messaging/attachments";
import { pickIncoming } from "~/features/messaging/incoming-media";
import {
  addIncoming,
  incomingFor,
  removeIncoming,
  setIncomingProgress,
} from "~/features/messaging/incoming-store";
import { useLinkPrefetch } from "~/features/messaging/link-previews";
import { Composer, useComposerBottomInset } from "./composer";
import {
  discardStaged,
  draftKey,
  keepForDraft,
  readDraft,
  saveDraftFiles,
} from "./drafts";
import { KeyboardSticky } from "./keyboard-sticky";
import { useComposerEmoji } from "./use-emoji-entry";

/** Calls `first` with each change to the text, then `then`. */
function alsoTo(
  first: (text: string) => void,
  then: ((text: string, sent: boolean) => void) | undefined,
) {
  return (text: string, sent: boolean) => {
    first(text);
    then?.(text, sent);
  };
}

/**
 * Opens a picker and stages what's picked in `key`'s draft. From the
 * library, items show as soon as the picker closes, while they come over
 * (incoming-media.ts); other pickers show nothing until the files are
 * ready, then they animate in.
 */
async function pickInto(
  key: string,
  source: AttachmentSource,
  limit: number,
  add: (files: readonly StagedFile[]) => void,
) {
  const incoming =
    source === "library"
      ? await pickIncoming(limit, {
          onProgress: (id, progress) => setIncomingProgress(key, id, progress),
          onSettled: (id, file) => {
            removeIncoming(key, id);
            if (file !== null) add([file]);
          },
        }).catch(() => null)
      : null;
  if (incoming !== null) {
    if (incoming.items.length > 0) {
      addIncoming(key, incoming.items, incoming.cancel);
    }
    return;
  }
  add(await pickAttachments(source, { limit }));
}

/**
 * What's picked for the next message, kept in the draft `key`, and
 * `restage` to change it.
 */
function useStaged(key: string) {
  const [staged, setStaged] = useState(() => readDraft(key).files);
  return {
    staged,
    /**
     * Changes the staged files and saves them in the draft. Starts from
     * the draft's, which are current even after awaiting a picker.
     */
    restage: (
      change: (current: readonly StagedFile[]) => readonly StagedFile[],
    ) => {
      const next = change(readDraft(key).files);
      saveDraftFiles(key, next);
      setStaged(next);
    },
  };
}

/**
 * The composer floating over the bottom of a conversation or thread,
 * holding what's picked for the next message until it's sent, in its draft
 * on this device. Reports its height so messages can scroll under it.
 */
export function FloatingComposer({
  ref,
  draftId,
  mentionable,
  report,
  onSend,
  onChangeText,
  replyingTo,
  onCancelReply,
  edit,
  placeholder,
  space,
}: {
  ref?: Ref<ComposerHandle>;
  /** Whose draft it keeps: the conversation's, or a thread's. */
  draftId: string;
  /** Who can be @mentioned (see `Composer`). */
  mentionable?: readonly MentionCandidate[];
  /** Its height, for the list (see `useComposerHeight`). */
  report: ComposerReport;
  onSend: (draft: OutgoingDraft) => string;
  /** Every change to the text (see `Composer`), to report typing. */
  onChangeText?: (text: string, sent: boolean) => void;
  /** Set while the next message is a reply (see `Composer`). */
  replyingTo?: ReplyingTo;
  onCancelReply?: () => void;
  /** Editing a message of yours (see `Composer`). */
  edit?: EditSession;
  placeholder?: string;
  /** A channel's space, whose custom emoji its messages can use too. */
  space?: { readonly id: string; readonly name: string };
}) {
  const bottomInset = useComposerBottomInset();
  const { address } = useAccount();
  const key = draftKey(address, draftId);
  const links = useLinkPrefetch();
  const { staged, restage } = useStaged(key);
  const custom = useComposerEmoji(space);
  // One picker at a time: a second tap on the menu while one is still
  // handing over files does nothing.
  const picking = useRef(false);

  function full() {
    if (staged.length + incomingFor(key).length < MAX_ATTACHMENTS) {
      return false;
    }
    Alert.alert(
      "Too Many Attachments",
      `You can send up to ${MAX_ATTACHMENTS} at a time.`,
    );
    return true;
  }

  function add(files: readonly StagedFile[]) {
    restage((current) =>
      [...current, ...keepForDraft(files)].slice(0, MAX_ATTACHMENTS),
    );
  }

  async function pick(source: AttachmentSource) {
    if (picking.current || full()) return;
    picking.current = true;
    const limit = MAX_ATTACHMENTS - staged.length - incomingFor(key).length;
    await pickInto(key, source, limit, add).finally(() => {
      picking.current = false;
    });
  }

  function paste(images: readonly PastedImage[]) {
    if (full()) return;
    add(stagePasted(images, MAX_ATTACHMENTS - staged.length));
  }

  return (
    <KeyboardSticky
      // With the keyboard up, the inset below the bar goes behind it.
      opened={bottomInset}
      // Floats over the messages, which scroll all the way to the bottom.
      style={{ bottom: 0, left: 0, position: "absolute", right: 0 }}
    >
      <Composer
        ref={ref}
        draftKey={key}
        bottomInset={bottomInset}
        staged={staged}
        mentionable={mentionable}
        report={report}
        replyingTo={replyingTo}
        onCancelReply={onCancelReply}
        edit={custom.editing(edit)}
        emoji={custom.emoji}
        placeholder={placeholder}
        onChangeText={alsoTo(links.onChangeText, onChangeText)}
        onPick={(source) => void pick(source)}
        onPaste={paste}
        onRemoveStaged={(id) => {
          const removed = staged.find((file) => file.id === id);
          if (removed !== undefined) discardStaged(removed);
          restage((current) => current.filter((file) => file.id !== id));
        }}
        onSend={(body, mentions) => {
          const messageId = onSend({
            body,
            emoji: custom.usedIn(body),
            files: staged,
            linkPreviews: links.cardsFor(body),
            mentions,
          });
          // The outbox uploads the files from where they are; the drafts
          // folder clears them out next launch.
          restage(() => []);
          return messageId;
        }}
      />
    </KeyboardSticky>
  );
}
