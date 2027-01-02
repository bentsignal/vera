import type { Conversation } from "@decentralized-convex/messages";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FieldGroup } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { NavigationRow } from "~/components/navigation-row";
import {
  InboxSection,
  LeaveSection,
  MembersSection,
} from "~/features/conversation-info/sections";
import { ThreadsSection } from "~/features/conversation-info/thread-items";
import { AccountScope, useAccount } from "~/features/messaging/account";
import { useConversation } from "~/features/messaging/conversations";
import { useProfileState } from "~/features/messaging/profiles";
import {
  spaceMemberCount,
  useSpace,
  useSpaceMembers,
} from "~/features/messaging/spaces";
import {
  threadPeople,
  useConversationThreads,
} from "~/features/messaging/thread-lists";
import { ProfileCard } from "~/features/profile/profile-card";
import { can } from "~/features/spaces/permissions";

interface CardProps {
  name: string;
  subtitle: string;
  avatarUrl?: string | null;
  channel?: boolean;
  onPressAffiliated?: () => void;
}

/** How many threads the info page lists before See All. */
const RECENT_THREADS = 3;

/** The most members a channel's info lists before View Members. */
const INLINE_MEMBERS = 15;

/**
 * The conversation's three newest threads with their people's names, for
 * its Threads section. Undefined until both have loaded.
 */
function useRecentThreads(conversationId: string) {
  const { isLoading, threads } = useConversationThreads({
    conversationId,
    limit: RECENT_THREADS,
    mine: false,
  });
  const recent = threads.slice(0, RECENT_THREADS);
  const profiles = useProfileState(threadPeople(recent));
  if (isLoading || profiles.isLoading) return undefined;
  return { profileOf: profiles.profileOf, threads: recent };
}

type RecentThreads = NonNullable<ReturnType<typeof useRecentThreads>>;

/**
 * The card, then inbox and alerts, threads, members, and leaving, as
 * allowed. A channel brings its own Channel Settings and members.
 */
function Details({
  conversation,
  card,
  channel,
  recent,
}: {
  conversation: Conversation;
  card: CardProps;
  channel?: { members: ReactNode; settings: ReactNode };
  recent: RecentThreads;
}) {
  const router = useRouter();
  const { address: account } = useAccount();
  const { conversationId, kind, members } = conversation;
  return (
    <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1 }}>
      <NativeHost style={{ flex: 1 }}>
        <FieldList clearsNavigationBar>
          <ProfileCard {...card} />
          <FieldGroup.Section>
            <NavigationRow
              icon={{ android: "search", ios: "magnifyingglass" }}
              label="Search Messages"
              onPress={() =>
                router.push({
                  params: { account, conversationId, title: card.name },
                  pathname: "/conversation-search/[conversationId]",
                })
              }
            />
          </FieldGroup.Section>
          <InboxSection conversation={conversation} />
          {channel?.settings}
          <ThreadsSection
            conversationId={conversationId}
            title={card.name}
            threads={recent.threads}
            profileOf={recent.profileOf}
          />
          {channel?.members}
          {kind === "group" && (
            <MembersSection
              members={members}
              // Anyone in a group can add people.
              onAdd={() =>
                router.push({
                  params: { account, conversationId },
                  pathname: "/add-people",
                })
              }
            />
          )}
          {kind === "group" && (
            <LeaveSection conversationId={conversationId} name={card.name} />
          )}
        </FieldList>
      </NativeHost>
    </Animated.View>
  );
}

/**
 * A channel, named with its space once that loads. Its members are its
 * space's: listed here when there are few, else behind View Members.
 */
function ChannelDetails({
  conversation,
  title,
  recent,
}: {
  conversation: Conversation;
  title: string;
  recent: RecentThreads;
}) {
  const router = useRouter();
  const { address: account } = useAccount();
  const { isLoading, space } = useSpace(conversation.spaceId ?? "");
  const spaceMembers = useSpaceMembers(space);
  if (isLoading) return null;
  const spaceId = conversation.spaceId ?? "";
  const { conversationId } = conversation;
  const few =
    !spaceMembers.hasMore && spaceMembers.members.length <= INLINE_MEMBERS;
  const members = few ? (
    <MembersSection
      members={spaceMembers.members.map(({ accountId }) => accountId)}
      spaceId={spaceId}
    />
  ) : (
    <FieldGroup.Section>
      <NavigationRow
        icon={{ android: "groups", ios: "person.2" }}
        label="View Members"
        value={space === undefined ? undefined : spaceMemberCount(space)}
        onPress={() =>
          router.push({
            params: { account, spaceId },
            pathname: "/space-members",
          })
        }
      />
    </FieldGroup.Section>
  );
  const settings = space !== undefined && can(space, "manageChannels") && (
    <FieldGroup.Section>
      <NavigationRow
        icon={{ android: "settings", ios: "gearshape" }}
        label="Channel Settings"
        onPress={() =>
          router.push({
            params: {
              account,
              conversationId,
              name: conversation.name ?? "",
              spaceId,
            },
            pathname: "/channel-settings",
          })
        }
      />
    </FieldGroup.Section>
  );
  return (
    <Details
      conversation={conversation}
      recent={recent}
      channel={{ members, settings }}
      card={{
        avatarUrl: conversation.photoUrl,
        channel: true,
        name: title,
        subtitle: space === undefined ? "Channel" : `Channel in ${space.name}`,
      }}
    />
  );
}

function Info({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const { address } = useAccount();
  const { conversation, isLoading, profileOf, title } =
    useConversation(conversationId);
  const recent = useRecentThreads(conversationId);
  // Everything fades in together once loaded.
  if (isLoading) return null;
  if (conversation === undefined) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-body text-muted">
          This conversation doesn't exist.
        </Text>
      </View>
    );
  }
  // The title waits for the names it's made of.
  if (recent === undefined || title === "") return null;
  if (conversation.kind === "channel") {
    return (
      <ChannelDetails
        conversation={conversation}
        title={title}
        recent={recent}
      />
    );
  }
  if (conversation.kind === "group") {
    return (
      <Details
        conversation={conversation}
        recent={recent}
        card={{ name: title, subtitle: "Group" }}
      />
    );
  }
  const other =
    conversation.members.find((member) => member !== address) ?? address;
  const profile = profileOf(other);
  return (
    <Details
      conversation={conversation}
      recent={recent}
      card={{
        avatarUrl: profile.avatarUrl,
        name: title,
        onPressAffiliated: profile.affiliated
          ? () =>
              router.push({
                params: { account: address, address: other },
                pathname: "/affiliated",
              })
          : undefined,
        subtitle: other,
      }}
    />
  );
}

/** Details for a conversation: alerts, threads, who is in it, and leaving. */
export default function ConversationInfoScreen() {
  const { account, conversationId } = useLocalSearchParams<{
    /** The signed-in account the conversation is opened as. */
    account?: string;
    conversationId: string;
  }>();
  return (
    <AccountScope address={account}>
      <Info conversationId={conversationId} />
    </AccountScope>
  );
}
