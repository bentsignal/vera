import type { Channel, Space } from "@decentralized-convex/messages";
import { useState } from "react";

import { Avatar } from "~/components/avatar";
import { ListItem } from "~/components/list-item";
import { SegmentedSection } from "~/components/segmented-section";
import { CheckMark } from "~/features/compose/check-mark";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { ChannelList, ChannelListPage } from "~/features/spaces/channel-list";
import { can } from "~/features/spaces/permissions";
import { isPinned, setPinned } from "~/features/spaces/pins";
import { firstSection } from "~/lib/ui-modifiers";

const SCOPES = ["You", "Everyone"] as const;

/**
 * Which channels the space's page shows you, and with `manageChannels`
 * everyone.
 */
export default function PinnedChannelsScreen() {
  return (
    <ChannelListPage title="Pinned Channels">
      {(space, query) => <PinnedChannels query={query} space={space} />}
    </ChannelListPage>
  );
}

function PinnedChannels({ query, space }: { query: string; space: Space }) {
  const settings = useChannelSettings();
  const [tab, setTab] = useState<(typeof SCOPES)[number]>("You");
  const manages = can(space, "manageChannels");
  const scope = manages && tab === "Everyone" ? "everyone" : "you";

  function row(channel: Channel) {
    const on = isPinned(channel, scope);
    function toggle() {
      // It has said so already when it fails.
      void setPinned({ channel, pinned: !on, scope, settings, space }).catch(
        () => undefined,
      );
    }
    return (
      <ListItem
        key={channel.conversationId}
        leading={
          <Avatar
            channel
            name={channel.name}
            size="sm"
            uri={channel.photoUrl}
          />
        }
        trailing={<CheckMark checked={on} onChange={toggle} />}
        onPress={toggle}
      >
        {channel.name}
      </ListItem>
    );
  }

  return (
    <ChannelList
      header={
        manages ? (
          <SegmentedSection
            modifiers={firstSection}
            values={SCOPES}
            value={tab}
            onChange={setTab}
          />
        ) : undefined
      }
      query={query}
      renderRow={row}
      space={space}
    />
  );
}
