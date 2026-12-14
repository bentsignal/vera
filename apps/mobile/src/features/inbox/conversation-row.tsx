import { Pressable, Text, View } from "react-native";
import { Link } from "expo-router";

import type { ConversationSummary } from "./types";
import { Avatar } from "~/components/avatar";
import { SymbolIcon } from "~/components/symbol-icon";
import { alertsIcon } from "~/features/messaging/alerts";
import { usePrefetchConversation } from "~/features/messaging/prefetch";
import { usernameOf } from "~/features/messaging/profiles";
import { AffiliatedBadge } from "~/features/profile/affiliated-badge";
import { BotLabel } from "~/features/profile/bot-label";
import { formatInboxTimestamp } from "~/lib/format";

const CHANNEL_GLYPH = { android: "tag", ios: "number" } as const;

/**
 * Every Inbox row is this tall. One fixed height keeps the list's layout
 * exact when rows reorder (pinning moves one to the top), and lets iOS
 * size each native row up front.
 */
export const INBOX_ROW_HEIGHT = 84;

/**
 * The name, then a channel's space and its alerts: a crossed-out bell
 * when hidden, an @ when only mentions alert.
 */
function Title({ conversation }: { conversation: ConversationSummary }) {
  const icon = alertsIcon(conversation.alerts);
  return (
    <View className="flex-1 flex-row items-center gap-1">
      <Text
        numberOfLines={1}
        className="text-headline text-foreground shrink font-semibold"
      >
        {conversation.title}
      </Text>
      {conversation.affiliated && <AffiliatedBadge size={15} />}
      {conversation.bot && <BotLabel />}
      {conversation.spaceName !== null && (
        <Text numberOfLines={1} className="text-subhead text-muted shrink-[2]">
          {conversation.spaceName}
        </Text>
      )}
      {icon !== null && (
        <SymbolIcon
          accessibilityLabel={icon.label}
          name={icon.name}
          size={12}
          tintColorClassName="accent-muted"
        />
      )}
    </View>
  );
}

/** The end of a row's title line: its account, time, and chevron. */
export function RowMeta({
  account,
  at,
  showAccount,
}: {
  account: string;
  at: Date;
  showAccount: boolean;
}) {
  return (
    <>
      {showAccount && (
        <Text numberOfLines={1} className="text-footnote text-accent">
          {usernameOf(account)}
        </Text>
      )}
      <Text className="text-subhead text-muted">
        {formatInboxTimestamp(at)}
      </Text>
      <SymbolIcon
        name={{ android: "chevron_right", ios: "chevron.right" }}
        size={12}
        weight="semibold"
        tintColorClassName="accent-subtle"
      />
    </>
  );
}

/** The title line: name, pin, account, time, and chevron. */
function TopLine({
  conversation,
  showAccount,
}: {
  conversation: ConversationSummary;
  showAccount: boolean;
}) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Title conversation={conversation} />
      {conversation.pinnedAt !== null && (
        <SymbolIcon
          accessibilityLabel="Pinned"
          name={{ android: "push_pin", ios: "pin.fill" }}
          size={12}
          tintColorClassName="accent-accent"
        />
      )}
      <RowMeta
        account={conversation.account}
        at={conversation.lastActivityAt}
        showAccount={showAccount}
      />
    </View>
  );
}

/**
 * The row's look, with no touch handling: the unread dot, photo, title
 * line, and preview. `ConversationRow` makes it a link; on iOS the Inbox
 * hosts it inside a native SwiftUI row instead.
 */
export function ConversationRowContent({
  conversation,
  showAccount,
  separator = true,
}: {
  conversation: ConversationSummary;
  /** Names the account the conversation belongs to, when several show. */
  showAccount: boolean;
  /** Draws the hairline under the text (iOS's native rows draw their own). */
  separator?: boolean;
}) {
  const { kind, title, lastMessage, unreadCount } = conversation;
  return (
    <View className="flex-1 flex-row items-center">
      {/* iMessage's unread dot sits in a gutter left of the photo. */}
      <View className="w-6 items-center">
        {unreadCount > 0 && (
          <View
            accessibilityLabel="Unread"
            className="bg-accent size-[10px] rounded-full"
          />
        )}
      </View>
      <Avatar
        name={title}
        size="list"
        uri={conversation.avatarUrl}
        glyph={kind === "channel" ? CHANNEL_GLYPH : undefined}
      />
      <View
        className={`ml-3 min-h-[78px] flex-1 justify-center self-stretch py-2.5 pr-4 ${separator ? "border-b-hairline border-separator" : ""}`}
      >
        <TopLine conversation={conversation} showAccount={showAccount} />
        <Text
          numberOfLines={2}
          className="text-subhead text-muted pt-0.5 leading-[20px]"
        >
          {lastMessage}
        </Text>
      </View>
    </View>
  );
}

/** A tappable Inbox row that opens the conversation. */
export function ConversationRow({
  conversation,
  showAccount,
  onLongPress,
}: {
  conversation: ConversationSummary;
  showAccount: boolean;
  /** Opens the row's menu. */
  onLongPress?: () => void;
}) {
  const { account, id, title } = conversation;
  const prefetch = usePrefetchConversation();
  return (
    <Link
      href={{
        pathname: "/conversation/[conversationId]",
        params: { account, conversationId: id, title },
      }}
      asChild
    >
      <Pressable
        className="active:bg-fill flex-row"
        style={{ height: INBOX_ROW_HEIGHT }}
        // As a finger lands, before it's known to be a tap.
        onPressIn={() => prefetch(account, id)}
        onLongPress={onLongPress}
      >
        <ConversationRowContent
          conversation={conversation}
          showAccount={showAccount}
        />
      </Pressable>
    </Link>
  );
}
