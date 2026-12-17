import { useRouter } from "expo-router";

import type { Picked } from "./emoji-catalog";
import { useAccount } from "~/features/messaging/account";

/** What the open picker is for. */
export interface EmojiPickerRequest {
  /** The emoji already picked (your reactions' `emojiToken`s), shown selected. */
  readonly chosen: readonly string[];
  /** The conversation's space, for a channel: its emoji are offered too. */
  readonly space?: { readonly id: string; readonly name: string };
  readonly onPick: (picked: Picked) => void;
}

// The picker is a screen of its own, and a route's params can only carry
// strings, so what it's for waits here while it's open.
let request: EmojiPickerRequest | undefined;

/** What the picker on screen is for, if anything is waiting. */
export function emojiPickerRequest() {
  return request;
}

/**
 * Opens the emoji picker sheet for the account in scope, whose quick
 * reactions it edits; `onPick` runs with what's picked.
 */
export function useOpenEmojiPicker() {
  const router = useRouter();
  const { address } = useAccount();
  return (next: EmojiPickerRequest) => {
    request = next;
    router.push({ params: { account: address }, pathname: "/emoji-picker" });
  };
}
