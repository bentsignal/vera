import type { Space } from "@decentralized-convex/messages";
import { Button, FieldGroup } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { OptimisticChoice } from "~/components/optimistic-choice";
import { OptimisticSwitch } from "~/components/optimistic-switch";
import {
  ALERT_CHOICES,
  channelAlerts,
  spaceAlerts,
} from "~/features/messaging/alerts";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { useSpaceChannels } from "~/features/messaging/spaces";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { linkButton } from "~/lib/ui-modifiers";

/**
 * What the space alerts you about, then each channel's own alerts and
 * whether your Inbox lists it, all in one place.
 */
export default function SpaceNotificationsScreen() {
  return (
    <SpaceSubpage title="Notifications">
      {(space) => <Notifications space={space} />}
    </SpaceSubpage>
  );
}

function Notifications({ space }: { space: Space }) {
  const settings = useChannelSettings();
  const { channels, hasMore, loadMore } = useSpaceChannels(space);
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsTabBar>
        <FieldGroup.Section>
          <OptimisticChoice
            label="Notify Me About"
            value={spaceAlerts(space)}
            choices={ALERT_CHOICES}
            onChange={(alerts) =>
              settings.setSpaceAlerts.mutateAsync({
                alerts,
                spaceId: space.spaceId,
              })
            }
          />
        </FieldGroup.Section>
        <FieldGroup.Section title="Channels">
          {channels.map((channel) => (
            <OptimisticChoice
              key={channel.conversationId}
              label={`#${channel.name}`}
              value={channelAlerts(channel, space)}
              choices={ALERT_CHOICES}
              onChange={(alerts) =>
                settings.setAlerts.mutateAsync({
                  alerts,
                  conversationId: channel.conversationId,
                })
              }
            />
          ))}
        </FieldGroup.Section>
        <FieldGroup.Section title="Show in Inbox">
          {channels.map((channel) => (
            <OptimisticSwitch
              key={channel.conversationId}
              label={`#${channel.name}`}
              value={channel.showInInbox !== false}
              onChange={(show) =>
                settings.setShowInInbox.mutateAsync({
                  conversationId: channel.conversationId,
                  show,
                })
              }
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
