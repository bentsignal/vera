import { useAccounts } from "~/features/messaging/account";
import { useInbox } from "~/features/messaging/inbox";
import { useDisplayNames } from "~/features/messaging/profiles";
import { spaceMembersLabel, useSpaces } from "~/features/messaging/spaces";
import { normalizeSearch } from "./debounce";

function matches(needle: string, ...values: readonly string[]) {
  return values.some((value) => value.toLowerCase().includes(needle));
}

/**
 * Conversations, spaces, channels, and people that match a query, across
 * the visible accounts. Each result opens as the account it came from.
 */
export function useSearchDirectory() {
  const mine = new Set(useAccounts().map((account) => account.address));
  const { conversations = [], hasMore, loadMore } = useInbox();
  const { spaces } = useSpaces();
  // Each person once, reached through the first account that knows them.
  const people = new Map(
    conversations
      .flatMap((conversation) =>
        conversation.memberIds.map(
          (member) => [member, conversation.account] as const,
        ),
      )
      .filter(([member]) => !mine.has(member))
      .reverse(),
  );
  const displayName = useDisplayNames([...people.keys()]);
  return {
    conversations,
    spaces,
    people,
    mine,
    displayName,
    hasMore,
    loadMore,
  };
}

export type Directory = ReturnType<typeof useSearchDirectory>;

export function searchResults(
  query: string,
  { conversations, spaces, people, displayName }: Directory,
) {
  const needle = normalizeSearch(query);
  if (needle.length === 0) return [];

  return [
    ...conversations
      .filter((item) => matches(needle, item.title, item.lastMessage))
      .map((item) => ({
        id: `conversation:${item.key}`,
        kind: "conversation" as const,
        subtitle: item.lastMessage,
        target: {
          account: item.account,
          conversationId: item.id,
          title: item.title,
        },
        title: item.title,
      })),
    ...[...people]
      .filter(([person]) => matches(needle, person, displayName(person)))
      .map(([person, account]) => ({
        id: `person:${person}`,
        kind: "person" as const,
        subtitle: person,
        target: { account, accountId: person },
        title: displayName(person),
      })),
    ...spaces
      .filter((space) => matches(needle, space.name))
      .map((space) => ({
        id: `space:${space.key}`,
        kind: "space" as const,
        subtitle: spaceMembersLabel(space),
        target: {
          account: space.account,
          spaceId: space.spaceId,
        },
        title: space.name,
      })),
    ...spaces.flatMap((space) =>
      space.channels
        .filter((channel) => matches(needle, channel.name))
        .map((channel) => ({
          id: `channel:${space.account} ${channel.conversationId}`,
          kind: "channel" as const,
          subtitle: space.name,
          target: {
            account: space.account,
            conversationId: channel.conversationId,
            title: `#${channel.name}`,
          },
          title: `#${channel.name}`,
        })),
    ),
  ];
}

export type SearchResult = ReturnType<typeof searchResults>[number];
