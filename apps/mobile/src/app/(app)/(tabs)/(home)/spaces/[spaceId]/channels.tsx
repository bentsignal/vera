import type { Space } from "@decentralized-convex/messages";
import { Platform } from "react-native";
import { Stack, useRouter } from "expo-router";
import Add from "@expo/material-symbols/add.xml";

import { useAccount } from "~/features/messaging/account";
import { ChannelList, ChannelListPage } from "~/features/spaces/channel-list";
import { useChannelRow } from "~/features/spaces/channel-rows";
import { can } from "~/features/spaces/permissions";

/** Every channel in a space, searchable; managers add channels here. */
export default function TextChannelsScreen() {
  return (
    <ChannelListPage title="Text Channels">
      {(space, query) => <TextChannels query={query} space={space} />}
    </ChannelListPage>
  );
}

function TextChannels({ query, space }: { query: string; space: Space }) {
  const router = useRouter();
  const { address: account } = useAccount();
  const channelRow = useChannelRow(space);
  return (
    <>
      {can(space, "manageChannels") && (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button
            icon={Platform.OS === "ios" ? "plus" : Add}
            accessibilityLabel="New Channel"
            onPress={() =>
              router.push({
                params: { account, spaceId: space.spaceId },
                pathname: "/new-channel",
              })
            }
          />
        </Stack.Toolbar>
      )}
      <ChannelList query={query} renderRow={channelRow} space={space} />
    </>
  );
}
