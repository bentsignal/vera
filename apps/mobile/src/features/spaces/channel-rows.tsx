import type { Channel, Space } from "@decentralized-convex/messages";
import { useRouter } from "expo-router";

import { useAccount } from "~/features/messaging/account";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { usePrefetchConversation } from "~/features/messaging/prefetch";
import { channelMenuActions } from "./channel-actions";
import { ChannelRow } from "./channel-row";

/**
 * Draws a channel's row. Tap it to open the channel; touch and hold for
 * its settings (Show in Inbox, its alerts, and with `manageChannels` Pin
 * to Space Page, Channel Settings, and Delete). The rows go in their
 * section one by one: Android draws whatever one component renders as one
 * row, which piled a component's channels on top of each other.
 */
export function useChannelRow(space: Space) {
  const router = useRouter();
  const { address: account } = useAccount();
  const settings = useChannelSettings();
  const prefetch = usePrefetchConversation();
  return (channel: Channel) => (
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
  );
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
