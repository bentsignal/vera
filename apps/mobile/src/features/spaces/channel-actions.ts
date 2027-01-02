import type { Channel, Space } from "@decentralized-convex/messages";
import { Alert } from "react-native";

import type { PinScope } from "./pins";
import type { RowAction } from "~/features/inbox/row-actions";
import type { useChannelSettings } from "~/features/messaging/channel-settings";
import { alertMenuActions, channelAlerts } from "~/features/messaging/alerts";
import { can } from "./permissions";
import { isPinned, setPinned } from "./pins";

type Settings = ReturnType<typeof useChannelSettings>;

const PIN_ACTIONS = {
  everyone: {
    pin: {
      icon: { android: "group", ios: "person.2" },
      label: "Pin for Everyone",
    },
    unpin: {
      icon: { android: "group_off", ios: "person.2.slash" },
      label: "Unpin for Everyone",
    },
  },
  you: {
    pin: { icon: { android: "push_pin", ios: "pin" }, label: "Pin for Me" },
    unpin: {
      icon: { android: "keep_off", ios: "pin.slash" },
      label: "Unpin for Me",
    },
  },
} as const;

/** Pins a channel for you or everyone, or unpins it (see `setPinned`). */
function pinAction({
  scope,
  ...change
}: {
  channel: Channel;
  scope: PinScope;
  settings: Settings;
  space: Space;
}) {
  const pinned = isPinned(change.channel, scope);
  return {
    key: `pin-${scope}`,
    ...PIN_ACTIONS[scope][pinned ? "unpin" : "pin"],
    tone: "gray",
    onPress: () =>
      // It has said so already when it fails.
      void setPinned({ ...change, pinned: !pinned, scope }).catch(
        () => undefined,
      ),
  } satisfies RowAction;
}

/**
 * A channel's long-press menu in its space: Show in Inbox, its alerts (the
 * two levels it isn't at), Pin for Me, and with `manageChannels` Pin for
 * Everyone, Channel Settings, and Delete. Each shows its change right away.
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
  const pin = { channel, settings, space };
  return [
    inbox,
    ...alerts,
    // Hosts from before pins have none to change.
    ...(space.pinnedChannels === undefined
      ? []
      : [
          pinAction({ ...pin, scope: "you" }),
          ...(manages ? [pinAction({ ...pin, scope: "everyone" })] : []),
        ]),
    ...(manages ? [edit] : []),
    // A space keeps at least one channel.
    ...(manages && space.channels.length > 1 ? [remove] : []),
  ];
}
