import type { Channel, Space } from "@decentralized-convex/messages";
import { useRouter } from "expo-router";

import { useAccount } from "~/features/messaging/account";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { usePrefetchConversation } from "~/features/messaging/prefetch";
import { channelMenuActions } from "./channel-actions";
import { ChannelRow } from "./channel-row";

/**
 * Rows for some of a space's channels. Tap one to open it; touch and hold
 * for its settings (Show in Inbox, its alerts, and with `manageChannels`
 * Pin to Space Page, Channel Settings, and Delete).
 */
export function ChannelRows({
  channels,
  space,
}: {
  channels: readonly Channel[];
  space: Space;
}) {
  const router = useRouter();
  const { address: account } = useAccount();
  const settings = useChannelSettings();
  const prefetch = usePrefetchConversation();
  return channels.map((channel) => (
    <ChannelRow
      key={channel.conversationId}
      channel={channel}
      actions={channelMenuActions({
        channel,
        onSettings: () =>
          router.push({
            params: {
              account,
              conversationId: channel.conversationId,
              name: channel.name,
              spaceId: space.spaceId,
            },
            pathname: "/spaces/[spaceId]/channel",
          }),
        settings,
        space,
      })}
      onOpen={() => {
        prefetch(account, channel.conversationId);
        router.push({
          params: {
            account,
            conversationId: channel.conversationId,
            title: `#${channel.name}`,
          },
          pathname: "/conversation/[conversationId]",
        });
      }}
    />
  ));
}

/**
 * The channels a space's page shows: those it pinned, or until it pins
 * one (and from hosts without pins), its first.
 */
export function pinnedChannels(space: Space) {
  const pinned = space.pinnedChannels ?? [];
  if (pinned.length > 0) return pinned;
  return space.channels.slice(0, 1);
}
