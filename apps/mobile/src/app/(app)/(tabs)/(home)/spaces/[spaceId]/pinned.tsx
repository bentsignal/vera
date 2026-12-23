import type { Channel, Space } from "@decentralized-convex/messages";
import { useState } from "react";

import { SegmentedSection } from "~/components/segmented-section";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { useSpaceChannels } from "~/features/messaging/spaces";
import { ArrangeList } from "~/features/spaces/arrange-list";
import { ChannelListPage, NoResults } from "~/features/spaces/channel-list";
import { can } from "~/features/spaces/permissions";
import {
  isPinned,
  pinsOf,
  setPinned,
  setPinOrder,
} from "~/features/spaces/pins";
import { useChannelSearch } from "~/features/spaces/space-search";
import { firstSection } from "~/lib/ui-modifiers";

const SCOPES = ["You", "Everyone"] as const;

/**
 * Which channels the space's page shows you, and in what order; with
 * `manageChannels`, the same for everyone.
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
  const all = useSpaceChannels(space);
  const results = useChannelSearch(space.spaceId, query).data;
  const [tab, setTab] = useState<(typeof SCOPES)[number]>("You");
  const manages = can(space, "manageChannels");
  const scope = manages && tab === "Everyone" ? "everyone" : "you";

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
