import type { CustomEmoji } from "@decentralized-convex/messages";

import { MessageListFieldEmoji } from "~/features/native-list/native";

const HIDDEN = { height: 0, position: "absolute", width: 0 } as const;

/**
 * Draws the custom emoji the message field (`field`, its `nativeID`)
 * holds as their images rather than their `:name:`, where the binary can.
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
      emoji={emoji.map(({ name, url }) => ({ name, url }))}
      style={HIDDEN}
    />
  );
}
