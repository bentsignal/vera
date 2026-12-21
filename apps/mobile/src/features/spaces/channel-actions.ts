import type { Channel, Space } from "@decentralized-convex/messages";
import { Alert } from "react-native";
import { MAX_PINNED_CHANNELS } from "@decentralized-convex/messages";

import type { RowAction } from "~/features/inbox/row-actions";
import type { useChannelSettings } from "~/features/messaging/channel-settings";
import { alertMenuActions, channelAlerts } from "~/features/messaging/alerts";
import { can } from "./permissions";

type Settings = ReturnType<typeof useChannelSettings>;

/**
 * A channel's long-press menu in its space: Show in Inbox, its alerts (the
 * two levels it isn't at), and with `manageChannels` Pin to Space Page,
 * Channel Settings, and Delete. Each shows its change right away.
 */
export function channelMenuActions({
  channel,
  onSettings,
  settings,
  space,
}: {
  channel: Channel;
  onSettings: () => void;
  settings: Settings;
  space: Space;
}) {
  const { conversationId } = channel;
  const shown = channel.showInInbox !== false;
  const inbox = {
    key: "inbox",
    label: shown ? "Hide from Inbox" : "Show in Inbox",
    icon: shown
      ? { android: "visibility_off", ios: "eye.slash" }
      : { android: "visibility", ios: "eye" },
    tone: "gray",
    onPress: () =>
      void settings.setShowInInbox
        .mutateAsync({ conversationId, show: !shown })
        .catch(() => Alert.alert("Couldn't Change Channel", "Try again.")),
  } satisfies RowAction;
  const alerts = alertMenuActions(
    channelAlerts(channel, space),
    (level) =>
      void settings.setAlerts
        .mutateAsync({ alerts: level, conversationId })
        .catch(() => Alert.alert("Couldn't Change Alerts", "Try again.")),
  ) satisfies RowAction[];
  const pinned = channel.pinned === true;
  const pin = {
    key: "pin",
    label: pinned ? "Unpin from Space Page" : "Pin to Space Page",
    icon: pinned
      ? { android: "keep_off", ios: "pin.slash" }
      : { android: "push_pin", ios: "pin" },
    tone: "gray",
    onPress: () => {
      if (
        !pinned &&
        (space.pinnedChannels ?? []).length >= MAX_PINNED_CHANNELS
      ) {
        Alert.alert(
          "Can't Pin Channel",
          `A space pins up to ${MAX_PINNED_CHANNELS} channels.`,
        );
        return;
      }
      void settings.pinChannel
        .mutateAsync({ conversationId, pinned: !pinned })
        .catch(() => Alert.alert("Couldn't Change Channel", "Try again."));
    },
  } satisfies RowAction;
  const edit = {
    key: "settings",
    label: "Channel Settings",
    icon: { android: "settings", ios: "gearshape" },
    tone: "gray",
    onPress: onSettings,
  } satisfies RowAction;
  const remove = {
    key: "delete",
    label: "Delete Channel",
    icon: { android: "delete", ios: "trash" },
    tone: "destructive",
    onPress: () =>
      Alert.alert(
        `Delete #${channel.name}?`,
        "Its messages are deleted for everyone in the space.",
        [
          { style: "cancel", text: "Cancel" },
          {
            onPress: () =>
              void settings.deleteChannel
                .mutateAsync({ conversationId })
                .catch(() =>
                  Alert.alert("Couldn't Delete Channel", "Try again."),
                ),
            style: "destructive",
            text: "Delete",
          },
        ],
      ),
  } satisfies RowAction;
  const manages = can(space, "manageChannels");
  return [
    inbox,
    ...alerts,
    ...(manages ? [pin, edit] : []),
    // A space keeps at least one channel.
    ...(manages && space.channels.length > 1 ? [remove] : []),
  ];
}
