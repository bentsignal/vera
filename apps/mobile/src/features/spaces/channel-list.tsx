import type { Channel, Space } from "@decentralized-convex/messages";
import type { ReactNode } from "react";
import { Stack } from "expo-router";
import { Button, FieldGroup, Text } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { useSpaceChannels } from "~/features/messaging/spaces";
import { useSearchText } from "~/features/search/use-search-query";
import { useChannelSearch } from "~/features/spaces/space-search";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { secondaryTextStyle } from "~/lib/colors";
import { firstSection, linkButton } from "~/lib/ui-modifiers";

/** A space's page with a search field in its header, for a `ChannelList`. */
export function ChannelListPage({
  children,
  title,
}: {
  children: (space: Space, query: string) => ReactNode;
  title: string;
}) {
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
      <SpaceSubpage title={title}>
        {(space) => children(space, text.query)}
      </SpaceSubpage>
    </>
  );
}

/**
 * Every channel in a space, or those `query` finds, each drawn by
 * `renderRow`.
 */
export function ChannelList({
  query,
  renderRow,
  space,
}: {
  query: string;
  renderRow: (channel: Channel) => ReactNode;
  space: Space;
}) {
  const all = useSpaceChannels(space);
  const results = useChannelSearch(space.spaceId, query).data;
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsTabBar>
        <FieldGroup.Section modifiers={firstSection}>
          {(results ?? all.channels).map(renderRow)}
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
  );
}

/** What a search that found no channels shows. */
export function NoResults() {
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsTabBar>
        <FieldGroup.Section modifiers={firstSection}>
          <Text textStyle={secondaryTextStyle}>No Results</Text>
        </FieldGroup.Section>
      </FieldList>
    </NativeHost>
  );
}
