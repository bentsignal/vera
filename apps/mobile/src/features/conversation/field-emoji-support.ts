import type { CustomEmoji } from "@decentralized-convex/messages";

import { MessageListFieldEmoji } from "~/features/native-list/native";

/**
 * The custom emoji the message field shows as a character each
 * (`field-emoji-text.ts`): none on a binary that can't draw them there,
 * where their `:name:` shows instead.
 */
export function inFieldEmoji(offered: readonly CustomEmoji[] | undefined) {
  return MessageListFieldEmoji === null ? [] : (offered ?? []);
}
