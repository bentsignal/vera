import type {
  AlertLevel,
  Channel,
  Space,
} from "@decentralized-convex/messages";
import { Alert } from "react-native";
import { Button, FieldGroup } from "@expo/ui";

import { Avatar } from "~/components/avatar";
import { FieldList } from "~/components/field-list";
import { MenuRow } from "~/components/menu-row";
import { NativeHost } from "~/components/native-host";
import { SymbolIcon } from "~/components/symbol-icon";
import {
  ALERT_CHOICES,
  channelAlerts,
  spaceAlerts,
} from "~/features/messaging/alerts";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { useSpaceChannels } from "~/features/messaging/spaces";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { firstSection, linkButton } from "~/lib/ui-modifiers";

/**
 * What the space alerts you about, then each channel's own alerts and
 * whether your Inbox lists it, in one menu per channel.
 */
export default function SpaceNotificationsScreen() {
  return (
    <SpaceSubpage title="Notifications">
      {(space) => <Notifications space={space} />}
    </SpaceSubpage>
  );
}

function labelOf(level: AlertLevel) {
  return ALERT_CHOICES.find((choice) => choice.value === level)?.label ?? "";
}

function alertOptions(level: AlertLevel, set: (level: AlertLevel) => void) {
  return ALERT_CHOICES.map((choice) => ({
    key: choice.value,
    label: choice.label,
    on: choice.value === level,
    onPress: () => set(choice.value),
  }));
}

/** The change shows at once; a failed one rolls back and says so. */
function reported(change: Promise<unknown>) {
  void change.catch(() =>
    Alert.alert("Couldn't Change Notifications", "Try again in a moment."),
  );
}

/** A channel's alerts, and an eye crossed out while the Inbox skips it. */
function ChannelRow({ channel, space }: { channel: Channel; space: Space }) {
  const { setAlerts, setShowInInbox } = useChannelSettings();
  const { conversationId } = channel;
  const level = channelAlerts(channel, space);
  const shown = channel.showInInbox !== false;
  return (
    <MenuRow
      label={`#${channel.name}`}
      leading={
        <Avatar channel name={channel.name} size="sm" uri={channel.photoUrl} />
      }
      marks={
        !shown && (
          <SymbolIcon
            accessibilityLabel="Hidden from Inbox"
            name={{ android: "visibility_off", ios: "eye.slash" }}
            size={16}
            tintColorClassName="accent-muted"
          />
        )
      }
      value={labelOf(level)}
      options={[
        alertOptions(level, (alerts) =>
          reported(setAlerts.mutateAsync({ alerts, conversationId })),
        ),
        [
          {
            key: "inbox",
            label: "Show in Inbox",
            on: shown,
            onPress: () =>
              reported(
                setShowInInbox.mutateAsync({ conversationId, show: !shown }),
              ),
          },
        ],
      ]}
    />
  );
}

function Notifications({ space }: { space: Space }) {
  const { setSpaceAlerts } = useChannelSettings();
  const { channels, hasMore, loadMore } = useSpaceChannels(space);
  const level = spaceAlerts(space);
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsTabBar>
        <FieldGroup.Section modifiers={firstSection}>
          <MenuRow
            label="Notify Me About"
            value={labelOf(level)}
            options={[
              alertOptions(level, (alerts) =>
                reported(
                  setSpaceAlerts.mutateAsync({
                    alerts,
                    spaceId: space.spaceId,
                  }),
                ),
              ),
            ]}
          />
        </FieldGroup.Section>
        <FieldGroup.Section title="Channels">
          {channels.map((channel) => (
            <ChannelRow
              key={channel.conversationId}
              channel={channel}
              space={space}
            />
          ))}
          {hasMore && (
            <Button
              label="Show More"
              variant="text"
              modifiers={linkButton}
              onPress={loadMore}
            />
          )}
        </FieldGroup.Section>
      </FieldList>
    </NativeHost>
  );
}
