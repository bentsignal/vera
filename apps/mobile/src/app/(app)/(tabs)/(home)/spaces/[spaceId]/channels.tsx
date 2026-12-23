import type { Space } from "@decentralized-convex/messages";
import { Platform } from "react-native";
import { Stack, useRouter } from "expo-router";
import Add from "@expo/material-symbols/add.xml";
import { Button, FieldGroup, Text } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { useAccount } from "~/features/messaging/account";
import { useSpaceChannels } from "~/features/messaging/spaces";
import { useSearchText } from "~/features/search/use-search-query";
import { useChannelRow } from "~/features/spaces/channel-rows";
import { can } from "~/features/spaces/permissions";
import { useChannelSearch } from "~/features/spaces/space-search";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { secondaryTextStyle } from "~/lib/colors";
import { firstSection, linkButton } from "~/lib/ui-modifiers";

/** Every channel in a space, searchable; managers add channels here. */
export default function TextChannelsScreen() {
  const text = useSearchText();
  return (
    <>
      <Stack.SearchBar
        placeholder="Search"
        autoCapitalize="none"
        hideWhenScrolling={false}
        obscureBackground={false}
        onChangeText={(event) => text.onChangeText(event.nativeEvent.text)}
        onCancelButtonPress={text.clear}
      />
      <SpaceSubpage title="Text Channels">
        {(space) => <TextChannels query={text.query} space={space} />}
      </SpaceSubpage>
    </>
  );
}

function TextChannels({ query, space }: { query: string; space: Space }) {
  const router = useRouter();
  const { address: account } = useAccount();
  const all = useSpaceChannels(space);
  const found = useChannelSearch(space.spaceId, query);
  const results = found.data;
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
      <NativeHost style={{ flex: 1 }}>
        <FieldList clearsTabBar>
          <FieldGroup.Section modifiers={firstSection}>
            {(results ?? all.channels).map(channelRow)}
            {results === undefined && all.hasMore && (
              <Button
                label="Show More"
                variant="text"
                modifiers={linkButton}
                onPress={all.loadMore}
              />
            )}
            {results?.length === 0 && (
              <Text textStyle={secondaryTextStyle}>No Results</Text>
            )}
          </FieldGroup.Section>
        </FieldList>
      </NativeHost>
    </>
  );
}
