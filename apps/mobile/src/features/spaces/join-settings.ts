import type { Space } from "@decentralized-convex/messages";
import { Alert } from "react-native";
import { MAX_INBOX_CHANNELS } from "@decentralized-convex/messages";

/**
 * Whether the space's loaded channels already show the most in new
 * members' Inboxes (not counting `except`). The host checks all of them.
 */
export function inboxFull(space: Space, except?: string) {
  const shown = space.channels.filter(
    (channel) =>
      channel.joinShowsInInbox !== false && channel.conversationId !== except,
  );
  return shown.length >= MAX_INBOX_CHANNELS;
}

export function alertInboxFull() {
  Alert.alert(
    "Too Many Channels",
    `New members start with up to ${MAX_INBOX_CHANNELS} channels in their Inbox. Turn one off first.`,
  );
}
