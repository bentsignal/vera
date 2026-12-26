import type { Channel, Space } from "@decentralized-convex/messages";
import { Alert } from "react-native";
import { MAX_SPACE_PINS } from "@decentralized-convex/messages";

import type { useChannelSettings } from "~/features/messaging/channel-settings";

type Settings = ReturnType<typeof useChannelSettings>;

/** Whose pins: your own, or the ones a space pins for everyone. */
export type PinScope = "everyone" | "you";

export const PINS_TITLE = {
  everyone: "Space Pins",
  you: "Your Pins",
} as const satisfies Record<PinScope, string>;

/** Whether a channel is one of your pins, or of the space's. */
export function isPinned(channel: Channel, scope: PinScope) {
  return (
    (scope === "you" ? channel.pinned : channel.pinnedForEveryone) === true
  );
}

/** Your pins in a space, or the space's, in order. */
export function pinsOf(space: Space, scope: PinScope) {
  return (scope === "you" ? space.pinnedChannels : space.everyonePins) ?? [];
}

/**
 * Pins a channel for you or for everyone, or unpins it, saying so when the
 * space has no room for another or it fails. Rejects then, for a switch to
 * go back.
 */
export function setPinned({
  channel,
  pinned,
  scope,
  settings,
  space,
}: {
  channel: Channel;
  pinned: boolean;
  scope: PinScope;
  settings: Settings;
  space: Space;
}) {
  if (
    pinned &&
    scope === "everyone" &&
    pinsOf(space, scope).length >= MAX_SPACE_PINS
  ) {
    Alert.alert(
      "Can't Pin Channel",
      `A space can pin up to ${MAX_SPACE_PINS} channels for everyone.`,
    );
    return Promise.reject(new Error("TOO_MANY_PINNED"));
  }
  const pin =
    scope === "you" ? settings.pinChannel : settings.pinChannelForEveryone;
  return pin
    .mutateAsync({ conversationId: channel.conversationId, pinned })
    .catch((error: unknown) => {
      Alert.alert("Couldn't Change Channel", "Try again.");
      throw error;
    });
}

/** Puts your pins in a space, or the space's, in order. */
export function setPinOrder({
  ids,
  scope,
  settings,
  space: { spaceId },
}: {
  ids: readonly string[];
  scope: PinScope;
  settings: Settings;
  space: Space;
}) {
  const order =
    scope === "you" ? settings.orderPins : settings.orderPinsForEveryone;
  void order
    .mutateAsync({ conversationIds: [...ids], spaceId })
    .catch(() => Alert.alert("Couldn't Change Order", "Try again."));
}
