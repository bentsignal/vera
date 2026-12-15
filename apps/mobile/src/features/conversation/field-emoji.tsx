import type { CustomEmoji } from "@decentralized-convex/messages";

import { MessageListFieldEmoji } from "~/features/native-list/native";
import { fieldEmoji } from "./field-emoji-text";

const HIDDEN = { height: 0, position: "absolute", width: 0 } as const;

/**
 * Draws the custom emoji the message field (`field`, its `nativeID`)
 * holds as their images, where the binary can: each is a private use
 * character there (`field-emoji-text.ts`).
 */
export function FieldEmoji({
  field,
  emoji,
}: {
  field: string;
  emoji: readonly CustomEmoji[] | undefined;
}) {
  if (MessageListFieldEmoji === null || emoji === undefined) return null;
  return (
    <MessageListFieldEmoji
      field={field}
      emoji={fieldEmoji(emoji)}
      style={HIDDEN}
    />
  );
}
