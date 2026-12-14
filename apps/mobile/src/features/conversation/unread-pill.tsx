import type { Conversation } from "@decentralized-convex/messages";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ReadPlace } from "./unread";
import type { useMessages } from "~/features/messaging/messages";
import type { UnreadDivider } from "~/features/native-list/list-props";
import { SymbolIcon } from "~/components/symbol-icon";
import { StatusPill, useAccountOffline } from "~/features/saved/offline-pill";
import { CONVERSATION_HEADER_HEIGHT } from "./conversation-header";
import { readPlaceOf, unreadState } from "./unread";

/**
 * Your place as the conversation opened, kept while it's open: reading it
 * moves your place to the newest message straight away (`useMarkRead`).
 * Taken from the first answer, from before that.
 */
function useReadPlace(conversation: Conversation | undefined) {
  const [place, setPlace] = useState<ReadPlace | null>();
  if (place === undefined && conversation !== undefined) {
    setPlace(readPlaceOf(conversation));
  }
  return place ?? null;
}

/**
 * What you hadn't read when you opened the conversation: the pill saying
 * how many, which jumps up to the oldest of them, loading older messages
 * until it's there, and the list's "New messages" over it. The pill goes
 * once you've jumped, or once you've scrolled up to "New messages"
 * yourself. Only your own read place is used: nothing here tells anyone
 * else what you've read.
 */
export function useUnread(
  conversation: Conversation | undefined,
  messages: ReturnType<typeof useMessages>,
  self: string,
) {
  const place = useReadPlace(conversation);
  const state = unreadState(messages.messages, {
    hasOlder: messages.hasOlder,
    place,
    self,
  });
  // Shown only once the list has said what's on screen, so a pill for
  // messages already in view never flashes.
  const [placed, setPlaced] = useState(false);
  const [seen, setSeen] = useState(false);
  const [reveal, setReveal] = useState(false);
  // While jumping, an older page at a time until the oldest unread is in.
  const oldest = messages.messages[0]?.sentAt.getTime();
  const [askedBefore, setAskedBefore] = useState<number>();
  if (reveal && !state.reached && oldest !== askedBefore) {
    setAskedBefore(oldest);
    messages.loadOlder();
  }
  return {
    pill: {
      label: state.label,
      shown:
        messages.anchor === undefined && placed && !seen && state.count > 0,
      onPress: () => {
        setSeen(true);
        setReveal(true);
      },
    },
    divider: {
      from: state.firstId,
      reveal,
      onShown: (seenNow: boolean) => {
        setPlaced(true);
        if (!seenNow) return;
        setSeen(true);
        setReveal(false);
      },
    } satisfies UnreadDivider,
  };
}

/**
 * "12 unread", in the theme's color under the header, like the header's
 * `OfflinePill` (which takes its place while it's up).
 */
export function UnreadPill({
  label,
  shown,
  onPress,
}: ReturnType<typeof useUnread>["pill"]) {
  const insets = useSafeAreaInsets();
  const offline = useAccountOffline();
  const gap = Platform.OS === "android" ? 12 : 0;
  return (
    <StatusPill
      accent
      accessibilityHint="Scrolls up to the oldest unread message"
      shown={shown && !offline}
      top={insets.top + CONVERSATION_HEADER_HEIGHT + gap}
      onPress={onPress}
    >
      <View className="flex-row items-center gap-1">
        <SymbolIcon
          name={{ android: "arrow_upward", ios: "arrow.up" }}
          size={11}
          weight="semibold"
          tintColorClassName="accent-on-accent"
        />
        <Text
          accessibilityLiveRegion="polite"
          className="text-footnote text-on-accent font-semibold"
        >
          {label}
        </Text>
      </View>
    </StatusPill>
  );
}
