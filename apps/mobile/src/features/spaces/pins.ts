import type { Channel, Space } from "@decentralized-convex/messages";
import { Alert } from "react-native";
import { MAX_PINNED_CHANNELS } from "@decentralized-convex/messages";

import type { useChannelSettings } from "~/features/messaging/channel-settings";

type Settings = ReturnType<typeof useChannelSettings>;

/** Whose page of a space a pin changes: your own, or everyone's. */
export type PinScope = "everyone" | "you";

/** Whether a channel is pinned to your page, or to everyone's. */
export function isPinned(channel: Channel, scope: PinScope) {
  return (
    (scope === "you" ? channel.pinned : channel.pinnedForEveryone) === true
  );
}

/** The channels pinned to your page, or to everyone's, in order. */
export function pinsOf(space: Space, scope: PinScope) {
  return (scope === "you" ? space.pinnedChannels : space.everyonePins) ?? [];
}

/** Whether you, or the space, have no pins left for a channel. */
function pinsFull(channel: Channel, scope: PinScope, space: Space) {
  if (scope === "you") {
    // One the space pins only comes back to its place.
    if (channel.pinnedForEveryone === true) return false;
    const own = pinsOf(space, scope).filter(
      (item) => item.pinnedByCaller === true,
    );
    return own.length >= MAX_PINNED_CHANNELS;
  }
  return pinsOf(space, scope).length >= MAX_PINNED_CHANNELS;
}

/**
 * Pins a channel to your page of its space, or everyone's, or takes it
 * off, saying so when there's no room for another or it fails. Rejects
 * then, for a switch to go back.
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
  if (pinned && pinsFull(channel, scope, space)) {
    Alert.alert(
      "Can't Pin Channel",
      scope === "you"
        ? `You can pin up to ${MAX_PINNED_CHANNELS} channels in a space.`
        : `A space can pin up to ${MAX_PINNED_CHANNELS} channels for everyone.`,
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

/** Puts the channels on your page of a space, or everyone's, in order. */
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
