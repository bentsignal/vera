import type { Channel, Space } from "@decentralized-convex/messages";
import { useLocalSearchParams } from "expo-router";

import type { PinScope } from "~/features/spaces/pins";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { useSpaceChannels } from "~/features/messaging/spaces";
import { ArrangeList } from "~/features/spaces/arrange-list";
import { ChannelListPage, NoResults } from "~/features/spaces/channel-list";
import {
  isPinned,
  PINS_TITLE,
  pinsOf,
  setPinned,
  setPinOrder,
} from "~/features/spaces/pins";
import { useChannelSearch } from "~/features/spaces/space-search";

/**
 * Which channels you have pinned in a space, and in what order, or
 * which it pins for everyone (`manageChannels`).
 */
export default function PinnedChannelsScreen() {
  const { scope } = useLocalSearchParams<{
    /** Whose pins (absent: yours). */
    scope?: PinScope;
  }>();
  const shown = scope === "everyone" ? "everyone" : "you";
  return (
    <ChannelListPage title={PINS_TITLE[shown]}>
      {(space, query) => (
        <PinnedChannels query={query} scope={shown} space={space} />
      )}
    </ChannelListPage>
  );
}

function PinnedChannels({
  query,
  scope,
  space,
}: {
  query: string;
  scope: PinScope;
  space: Space;
}) {
  const settings = useChannelSettings();
  const all = useSpaceChannels(space);
  const results = useChannelSearch(space.spaceId, query).data;

  function toggle(channel: Channel) {
    const pinned = !isPinned(channel, scope);
    // It has said so already when it fails.
    void setPinned({ channel, pinned, scope, settings, space }).catch(
      () => undefined,
    );
  }

  if (results?.length === 0) return <NoResults />;
  return (
    <ArrangeList
      // A search lists what it finds, pinned or not.
      items={results === undefined ? pinsOf(space, scope) : []}
      others={
        results ?? all.channels.filter((channel) => !isPinned(channel, scope))
      }
      pins={{
        isPinned: (channel) => isPinned(channel, scope),
        onToggle: toggle,
      }}
      onMore={results === undefined && all.hasMore ? all.loadMore : undefined}
      onReorder={(ids) => setPinOrder({ ids, scope, settings, space })}
    />
  );
}
