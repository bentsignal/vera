import type { Channel, Space } from "@decentralized-convex/messages";

import { Avatar } from "~/components/avatar";
import { ListItem } from "~/components/list-item";
import { CheckMark } from "~/features/compose/check-mark";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { ChannelList, ChannelListPage } from "~/features/spaces/channel-list";
import { setPinned } from "~/features/spaces/pins";

/** Which channels the space's page shows (`manageChannels`). */
export default function PinnedChannelsScreen() {
  return (
    <ChannelListPage title="Pinned Channels">
      {(space, query) => <PinnedChannels query={query} space={space} />}
    </ChannelListPage>
  );
}

function PinnedChannels({ query, space }: { query: string; space: Space }) {
  const settings = useChannelSettings();
  // Searches aren't updated as pins change; the space's own list is.
  const pinned = new Set(
    (space.pinnedChannels ?? []).map((channel) => channel.conversationId),
  );

  function row(channel: Channel) {
    const on = pinned.has(channel.conversationId);
    function toggle() {
      // It has said so already when it fails.
      void setPinned({ channel, pinned: !on, settings, space }).catch(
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

  return <ChannelList query={query} renderRow={row} space={space} />;
}
