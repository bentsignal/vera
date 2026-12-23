import type { Channel, Space } from "@decentralized-convex/messages";
import { Alert } from "react-native";
import { MAX_PINNED_CHANNELS } from "@decentralized-convex/messages";

import type { useChannelSettings } from "~/features/messaging/channel-settings";

/**
 * Pins a channel to its space's page or takes it off, saying so when the
 * space has no room for another or it fails. Rejects then, for a switch
 * to go back.
 */
export function setPinned({
  channel: { conversationId },
  pinned,
  settings,
  space,
}: {
  channel: Channel;
  pinned: boolean;
  settings: Pick<ReturnType<typeof useChannelSettings>, "pinChannel">;
  space: Space;
}) {
  if (pinned && (space.pinnedChannels ?? []).length >= MAX_PINNED_CHANNELS) {
    Alert.alert(
      "Can't Pin Channel",
      `A space pins up to ${MAX_PINNED_CHANNELS} channels.`,
    );
    return Promise.reject(new Error("TOO_MANY_PINNED"));
  }
  return settings.pinChannel
    .mutateAsync({ conversationId, pinned })
    .catch((error: unknown) => {
      Alert.alert("Couldn't Change Channel", "Try again.");
      throw error;
    });
}
