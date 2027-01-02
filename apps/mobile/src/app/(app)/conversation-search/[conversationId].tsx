import type { SearchBarCommands } from "react-native-screens";
import { useEffect, useRef } from "react";
import { Text } from "react-native";
import {
  Stack,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from "expo-router";

import type { MessageHit } from "~/features/search/use-message-search";
import { ScreenList } from "~/components/screen-list";
import { messageDestination } from "~/features/activity/activity-destination";
import { AccountScope, useAccount } from "~/features/messaging/account";
import { useConversation } from "~/features/messaging/conversations";
import { FilterBar, FilterSuggestions } from "~/features/search/filter-bar";
import { MessageHitRow } from "~/features/search/message-row";
import { SearchProgress } from "~/features/search/search-progress";
import { searchWordsOf } from "~/features/search/snippet";
import { useMessageSearch } from "~/features/search/use-message-search";
import { useSearchFilters } from "~/features/search/use-search-filters";

/** The native stack's event this screen listens for. */
interface StackEvents {
  addListener: (
    type: "transitionEnd",
    listener: (event: { data: { closing: boolean } }) => void,
  ) => () => void;
}

function ConversationSearch({
  conversationId,
  title,
}: {
  conversationId: string;
  title: string;
}) {
  const router = useRouter();
  const { address: account } = useAccount();
  const searchBar = useRef<SearchBarCommands>(null);
  const navigation = useNavigation<StackEvents>();
  const { members } = useConversation(conversationId);
  const state = useSearchFilters(searchBar, { account, members });
  const { complete, hits, loadMore, query, searching, filtered } =
    useMessageSearch(
      state.pending ? "" : state.text,
      state.pending ? [] : state.filters,
      {
        account,
        conversationId,
      },
    );
  const words = searchWordsOf(query);
  // Opening the screen puts the field over the keyboard once it has slid
  // in: iOS ignores focusing a search bar that's still moving.
  // eslint-disable-next-line no-restricted-syntax -- Only the stack's transitionEnd event says when the push has finished.
  useEffect(
    () =>
      navigation.addListener("transitionEnd", (event) => {
        if (!event.data.closing) searchBar.current?.focus();
      }),
    [navigation],
  );

  function open(hit: MessageHit) {
    const destination = messageDestination({
      account,
      conversationId,
      message: hit.message,
      title,
    });
    // A message in the conversation goes back to it, now at the message;
    // a reply kept in its thread opens the thread on top.
    if (destination.pathname === "/conversation/[conversationId]") {
      // Ending the search first: going back with it active left iOS's
      // search blur over the conversation.
      searchBar.current?.cancelSearch();
      router.dismissTo(destination);
    } else {
      router.push(destination);
    }
  }

  return (
    <>
      <Stack.Title>Search</Stack.Title>
      <Stack.SearchBar
        ref={searchBar}
        placeholder={`Search ${title}`}
        autoCapitalize="none"
        autoFocus
        hideWhenScrolling={false}
        obscureBackground={false}
        onChangeText={(event) => state.onChangeText(event.nativeEvent.text)}
      />
      {state.pending ? (
        <FilterSuggestions state={state} />
      ) : (
        <ScreenList
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={<FilterBar state={state} />}
          data={hits ?? []}
          keyExtractor={(hit) => hit.key}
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
          renderItem={({ item }) => (
            <MessageHitRow
              hit={item}
              inConversation
              words={words}
              onPress={() => open(item)}
            />
          )}
        />
      )}
      <SearchProgress searching={searching} />
    </>
  );
}

export default function ConversationSearchScreen() {
  const { account, conversationId, title } = useLocalSearchParams<{
    /** The signed-in account the conversation is opened as. */
    account?: string;
    conversationId: string;
    /** The conversation's name, for the search field. */
    title?: string;
  }>();
  return (
    <AccountScope address={account}>
      <ConversationSearch conversationId={conversationId} title={title ?? ""} />
    </AccountScope>
  );
}
