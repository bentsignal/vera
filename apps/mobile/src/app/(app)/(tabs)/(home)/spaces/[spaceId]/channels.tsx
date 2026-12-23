import type { Space } from "@decentralized-convex/messages";
import { useState } from "react";
import { Alert, Platform } from "react-native";
import { Stack, useRouter } from "expo-router";
import Add from "@expo/material-symbols/add.xml";
import SwapVert from "@expo/material-symbols/swap_vert.xml";

import { sheetIcons } from "~/features/compose/sheet";
import { useAccount } from "~/features/messaging/account";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { useSpaceChannels } from "~/features/messaging/spaces";
import { ArrangeList } from "~/features/spaces/arrange-list";
import { ChannelList, ChannelListPage } from "~/features/spaces/channel-list";
import { useChannelRow } from "~/features/spaces/channel-rows";
import { can } from "~/features/spaces/permissions";

const ICONS =
  Platform.OS === "ios"
    ? { add: "plus" as const, arrange: "arrow.up.arrow.down" as const }
    : { add: Add, arrange: SwapVert };

/**
 * Every channel in a space, searchable; managers add channels and change
 * their order here.
 */
export default function TextChannelsScreen() {
  return (
    <ChannelListPage title="Text Channels">
      {(space, query) => <TextChannels query={query} space={space} />}
    </ChannelListPage>
  );
}

function TextChannels({ query, space }: { query: string; space: Space }) {
  const channelRow = useChannelRow(space);
  const [arranging, setArranging] = useState(false);
  const manages = can(space, "manageChannels");
  return (
    <>
      {manages && (
        <ManagerButtons
          arranging={arranging}
          space={space}
          onArrange={setArranging}
        />
      )}
      {manages && arranging && query === "" ? (
        <ArrangeChannels space={space} />
      ) : (
        <ChannelList query={query} renderRow={channelRow} space={space} />
      )}
    </>
  );
}

/** Reorder and New Channel in the header, or while reordering, Done. */
function ManagerButtons({
  arranging,
  onArrange,
  space,
}: {
  arranging: boolean;
  onArrange: (arranging: boolean) => void;
  space: Space;
}) {
  const router = useRouter();
  const { address: account } = useAccount();
  if (arranging) {
    return (
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={sheetIcons.done}
          accessibilityLabel="Done"
          variant="prominent"
          onPress={() => onArrange(false)}
        />
      </Stack.Toolbar>
    );
  }
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button
        icon={ICONS.arrange}
        accessibilityLabel="Reorder Channels"
        hidden={space.channels.length < 2}
        onPress={() => onArrange(true)}
      />
      <Stack.Toolbar.Button
        icon={ICONS.add}
        accessibilityLabel="New Channel"
        onPress={() =>
          router.push({
            params: { account, spaceId: space.spaceId },
            pathname: "/new-channel",
          })
        }
      />
    </Stack.Toolbar>
  );
}

/** The space's channels, to drag into order for everyone. */
function ArrangeChannels({ space }: { space: Space }) {
  const { channels, hasMore, loadMore } = useSpaceChannels(space);
  const { moveChannel } = useChannelSettings();
  return (
    <ArrangeList
      items={channels}
      onMore={hasMore ? loadMore : undefined}
      onReorder={(ids, conversationId) =>
        void moveChannel
          .mutateAsync({
            after: ids[ids.indexOf(conversationId) - 1] ?? null,
            conversationId,
          })
          .catch(() => Alert.alert("Couldn't Change Order", "Try again."))
      }
    />
  );
}
