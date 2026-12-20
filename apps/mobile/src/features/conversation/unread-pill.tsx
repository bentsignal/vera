import type { Conversation } from "@decentralized-convex/messages";
import { useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ReadPlace } from "./unread";
import type { useMessages } from "~/features/messaging/messages";
import type { UnreadDivider } from "~/features/native-list/list-props";
import { SymbolIcon } from "~/components/symbol-icon";
import { StatusPill, useAccountOffline } from "~/features/saved/offline-pill";
import { UNREAD_ROW_ID } from "./build-rows";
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
 * Older pages loaded ahead of a tap on the pill while it's up, so a jump
 * to an unread message among them only scrolls: adding a page lays out its
 * rows, which is best done while nothing moves. Further back than these,
 * the tap opens the conversation at your place instead (`openAtTime`).
 */
const PRELOAD_PAGES = 2;

/**
 * Loads older messages a page at a time while `preload`, up to
 * `PRELOAD_PAGES`, until the oldest unread is in (`reached`).
 */
function usePreloadToUnread(
  messages: ReturnType<typeof useMessages>,
  reached: boolean,
  preload: boolean,
) {
  const oldest = messages.messages[0]?.sentAt.getTime();
  const [asked, setAsked] = useState<{ before?: number; pages: number }>({
    pages: 0,
  });
  if (
    preload &&
    !reached &&
    asked.pages < PRELOAD_PAGES &&
    oldest !== asked.before
  ) {
    setAsked({ before: oldest, pages: asked.pages + 1 });
    messages.loadOlder();
  }
}

/**
 * What you hadn't read when you opened the conversation: the pill saying
 * how many, which jumps up to the oldest of them, and the list's "New
 * messages" over it, unless they all fit on the screen it opened to. The
 * pill goes once you've jumped, or once you've scrolled up to "New
 * messages" yourself. Only your own read place is
 * used: nothing here tells anyone else what you've read.
 */
export function useUnread(
  conversation: Conversation | undefined,
  messages: ReturnType<typeof useMessages>,
  self: string,
) {
  const place = useReadPlace(conversation);
  const state = unreadState(messages.messages, {
    // A window about to reopen (at the latest, when it fell behind) may
    // not say what's older yet: only messages back to your place say
    // it's reached. Nor does one whose oldest page is still loading, as
    // an older page reopening a conversation seen earlier can be.
    hasOlder:
      messages.hasOlder ||
      messages.next !== undefined ||
      (messages.pages[0] !== undefined && messages.pages[0].data === undefined),
    place,
    self,
  });
  // Shown only once the list has said what's on screen, so a pill for
  // messages already in view never flashes.
  const [placed, setPlaced] = useState(false);
  // "New messages" waits for that too, and isn't drawn at all when every
  // unread message was on the screen the conversation opened to. Otherwise
  // it's above the screen when it's added, so nothing on screen moves.
  // Opened at a message (from a notification), it's always drawn.
  const [drawn, setDrawn] = useState(false);
  const landed = useRef(false);
  const [seen, setSeen] = useState(false);
  const [reveal, setReveal] = useState(false);
  const shown =
    messages.anchor === undefined && placed && !seen && state.count > 0;
  usePreloadToUnread(messages, state.reached, shown);
  // What the pill says as it appears, kept while it's up: loading more
  // only firms up a count, which shouldn't tick up as you read it.
  const [label, setLabel] = useState<string>();
  if (shown && label === undefined) setLabel(state.label);
  return {
    pill: {
      label: label ?? state.label,
      shown,
      onPress: () => {
        setSeen(true);
        // Loaded: scroll up to it. Further back, open there instead, as
        // a notification would, and load either way from there.
        if (state.reached) setReveal(true);
        else if (place !== null)
          messages.openAtTime(place.readAt, UNREAD_ROW_ID);
      },
    },
    divider: {
      drawn,
      from: state.firstId,
      reveal,
      onShown: (seenNow: boolean) => {
        if (!landed.current) {
          landed.current = true;
          setPlaced(true);
          setDrawn(messages.anchor !== undefined || !seenNow);
        }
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
