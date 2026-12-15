import type { CustomEmoji } from "@decentralized-convex/messages";

import { MessageListFieldEmoji } from "~/features/native-list/native";
import { PASTE_IMAGES_NATIVE_ID } from "~/lib/paste-images";
import { fieldEmoji } from "./field-emoji-text";

const HIDDEN = { height: 0, position: "absolute", width: 0 } as const;

/**
 * Draws the custom emoji the message field (`PASTE_IMAGES_NATIVE_ID`)
 * holds as their images, where the binary can: each is a private use
 * character there (`field-emoji-text.ts`).
 */
export function FieldEmoji({
  emoji,
}: {
  emoji: readonly CustomEmoji[] | undefined;
}) {
  if (MessageListFieldEmoji === null || emoji === undefined) return null;
  return (
    <MessageListFieldEmoji
      field={PASTE_IMAGES_NATIVE_ID}
      emoji={fieldEmoji(emoji)}
      style={HIDDEN}
    />
  );
}
