import { Platform, Pressable, Text, View } from "react-native";
import { Stack, useFocusEffect, useRouter } from "expo-router";

import type { MessageHit } from "~/features/search/use-message-search";
import type { SearchResult } from "~/features/search/use-search";
import { ScreenList } from "~/components/screen-list";
import { SymbolIcon } from "~/components/symbol-icon";
import { messageDestination } from "~/features/activity/activity-destination";
import { FilterBar, FilterSuggestions } from "~/features/search/filter-bar";
import { MessageHitRow } from "~/features/search/message-row";
import {
  blurNativeSearch,
  focusNativeSearch,
  nativeSearchBarRef,
} from "~/features/search/native-search";
import { SearchProgress } from "~/features/search/search-progress";
import { searchWordsOf } from "~/features/search/snippet";
import { useMessageSearch } from "~/features/search/use-message-search";
import {
  searchResults,
  useSearchDirectory,
} from "~/features/search/use-search";
import { useSearchFilters } from "~/features/search/use-search-filters";

const ICONS = {
  channel: { android: "tag", ios: "number" },
  conversation: { android: "forum", ios: "bubble.left.and.bubble.right" },
  person: { android: "person", ios: "person.crop.circle" },
  space: { android: "grid_view", ios: "square.grid.2x2" },
} as const;

function ResultRow({
  result,
  onPress,
}: {
  result: SearchResult;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="active:bg-fill flex-row items-center gap-3 pl-4"
    >
      <SymbolIcon
        name={ICONS[result.kind]}
        size={22}
        tintColorClassName="accent-accent"
      />
      <View className="border-b-hairline border-separator flex-1 gap-0.5 py-3 pr-4">
        <Text numberOfLines={1} className="text-body text-foreground">
          {result.title}
        </Text>
        <Text numberOfLines={1} className="text-subhead text-muted">
          {result.subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

function Heading({ title }: { title: string }) {
  return (
    <Text className="text-footnote text-muted px-4 pt-6 pb-1 font-semibold uppercase">
      {title}
    </Text>
  );
}

/** The screen's rows: chats, people, and spaces, then messages under a heading. */
function rowsOf(
  results: readonly SearchResult[],
  hits: readonly MessageHit[] | undefined,
) {
  return [
    ...results.map((result) => ({
      id: result.id,
      kind: "result" as const,
      result,
    })),
    ...(hits === undefined || hits.length === 0
      ? []
      : [
          {
            id: "heading:messages",
            kind: "heading" as const,
            title: "Messages",
          },
        ]),
    ...(hits ?? []).map((hit) => ({
      hit,
      id: `message:${hit.key}`,
      kind: "message" as const,
    })),
  ];
}

function useFocusSearchBar() {
  // Selecting the tab opens the search field over the keyboard. The frame
  // waits for the native search bar to attach on the first visit.
  useFocusEffect(() => {
    const frame = requestAnimationFrame(focusNativeSearch);
    return () => {
      cancelAnimationFrame(frame);
      blurNativeSearch();
    };
  });
}

export default function SearchScreen() {
  const router = useRouter();
  const directory = useSearchDirectory();
  const state = useSearchFilters(nativeSearchBarRef, directory);
  // Everything shows the search the messages answer, so chats and people
  // never show for one search beside messages for another.
  const { complete, hits, loadMore, query, searching, filtered } =
    useMessageSearch(
      state.pending ? "" : state.text,
      state.pending ? [] : state.filters,
    );
  const results = filtered ? [] : searchResults(query, directory);
  const words = searchWordsOf(query);
  const rows = rowsOf(results, hits);

  useFocusSearchBar();

  function open(result: SearchResult) {
    const { target } = result;
    if ("spaceId" in target) {
      router.push({ params: target, pathname: "/spaces/[spaceId]" });
    } else if ("conversationId" in target) {
      router.push({
        params: target,
        pathname: "/conversation/[conversationId]",
      });
    } else {
      // People open their profile, which can start a conversation.
      router.push({
        params: { account: target.account, address: target.accountId },
        pathname: "/profile/[address]",
      });
    }
  }

  function openHit(hit: MessageHit) {
    router.push(
      messageDestination({
        account: hit.account,
        conversationId: hit.conversation.conversationId,
        message: hit.message,
        title: hit.title,
      }),
    );
  }

  return (
    <>
      {/* On iOS the detached search tab focuses immediately. A large
          title would briefly appear before the keyboard hides it. */}
      {Platform.OS === "ios" ? (
        <Stack.Screen options={{ headerLargeTitleEnabled: false }} />
      ) : (
        <Stack.Title>Search</Stack.Title>
      )}
      <Stack.SearchBar
        ref={nativeSearchBarRef}
        placeholder="People, chats, spaces, messages"
        autoCapitalize="none"
        hideWhenScrolling={false}
        obscureBackground={false}
        placement="automatic"
        onChangeText={(event) => state.onChangeText(event.nativeEvent.text)}
      />
      {state.pending ? (
        <FilterSuggestions state={state} />
      ) : (
        <ScreenList
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={<FilterBar state={state} />}
          data={rows}
          keyExtractor={(row) => row.id}
          getItemType={(row) => row.kind}
          onEndReached={loadMore}
          ListEmptyComponent={
            hits !== undefined &&
            complete &&
            (filtered || query.trim().length > 0) ? (
              <Text className="text-body text-muted pt-16 text-center">
                No results
              </Text>
            ) : null
          }
          renderItem={({ item }) =>
            item.kind === "heading" ? (
              <Heading title={item.title} />
            ) : item.kind === "message" ? (
              <MessageHitRow
                hit={item.hit}
                words={words}
                onPress={() => openHit(item.hit)}
              />
            ) : (
              <ResultRow
                result={item.result}
                onPress={() => open(item.result)}
              />
            )
          }
        />
      )}
      <SearchProgress searching={searching} />
    </>
  );
}
