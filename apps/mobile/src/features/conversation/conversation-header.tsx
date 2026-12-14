import type { SymbolViewProps } from "expo-symbols";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeIn,
  LayoutAnimationConfig,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useCSSVariable } from "uniwind";

import type { ConversationKind } from "~/features/inbox/types";
import { Avatar } from "~/components/avatar";
import { GlassSurface } from "~/components/glass-surface";
import { SymbolIcon } from "~/components/symbol-icon";
import { AffiliatedBadge } from "~/features/profile/affiliated-badge";
import { BotLabel } from "~/features/profile/bot-label";
import { OfflinePill, useAccountOffline } from "~/features/saved/offline-pill";

/** Matches the native glass bar buttons. */
export const BUTTON = 44;
const AVATAR = 52;
/** How far the name capsule tucks up under the photo, as in Messages. */
const CAPSULE_OVERLAP = 6;
const CAPSULE = 26;

/**
 * Height of the header below the status bar. Messages rest below it and
 * scroll up behind it.
 */
export const CONVERSATION_HEADER_HEIGHT =
  AVATAR + CAPSULE - CAPSULE_OVERLAP + 8;

const CHANNEL_GLYPH = { android: "tag", ios: "number" } as const;

/** How far below the status bar the soft edge reaches. */
const EDGE = 14;

/**
 * Says the account's PDS isn't answering, just under a header `height`
 * tall (below Android's solid bar).
 */
export function HeaderOfflinePill({ height }: { height: number }) {
  const insets = useSafeAreaInsets();
  const shown = useAccountOffline();
  const gap = Platform.OS === "android" ? 12 : 0;
  return <OfflinePill shown={shown} top={insets.top + height + gap} />;
}

/**
 * A soft edge behind the status bar only, like the system's scroll edge
 * effect: messages reach up behind the photo and name, and just the clock
 * and battery stay clear of them.
 */
export function TopEdge({
  height: barHeight = CONVERSATION_HEADER_HEIGHT,
}: {
  /** Android's bar: the header's height below the status bar. */
  height?: number;
}) {
  const insets = useSafeAreaInsets();
  const color = useCSSVariable("--color-background");
  if (Platform.OS === "android") return <AndroidBar height={barHeight} />;
  if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) {
    return null;
  }
  const height = insets.top + EDGE;
  const solid = Math.round(((insets.top * 0.6) / height) * 100);
  return (
    <View
      pointerEvents="none"
      className="absolute top-0 right-0 left-0"
      style={{
        experimental_backgroundImage: `linear-gradient(180deg, ${color}e6 0%, ${color}b3 ${solid}%, ${color}00 100%)`,
        height,
      }}
    />
  );
}

/**
 * Android has no glass to read messages through, so the header sits on a
 * solid bar with a hairline, like a Material top app bar.
 */
function AndroidBar({ height }: { height: number }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="none"
      className="bg-background border-separator absolute top-0 right-0 left-0"
      style={{
        borderBottomWidth: StyleSheet.hairlineWidth,
        height: insets.top + height + 6,
      }}
    />
  );
}

export function GlassCircleButton({
  icon,
  label,
  onPress,
  materialize = false,
}: {
  icon: SymbolViewProps["name"];
  label: string;
  onPress: () => void;
  /** It appears after the screen opens: the glass materializes. */
  materialize?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
    >
      <GlassSurface
        isInteractive
        materialize={materialize}
        className="items-center justify-center rounded-full"
        style={{ height: BUTTON, width: BUTTON }}
      >
        <SymbolIcon
          name={icon}
          size={19}
          weight="semibold"
          tintColorClassName="accent-foreground"
        />
      </GlassSurface>
    </Pressable>
  );
}

/**
 * The photo, `#` for channels, or initials, fading in over a blank circle
 * as data loads. Nothing fades out: a fading copy is left where the photo
 * was before the name capsule widened the header, so it would jump aside.
 */
function HeaderAvatar({
  title,
  kind,
  avatarUrl,
}: {
  title: string;
  kind: ConversationKind | undefined;
  avatarUrl: string | null;
}) {
  const isChannel = kind === "channel" || title.startsWith("#");
  return (
    <View style={{ height: AVATAR, width: AVATAR }}>
      {/* With the photo under the one fading in, so the blank circle's
          gray stays inside its edge as `Avatar` keeps it, with no ring. */}
      <Avatar name="" size="header" uri={avatarUrl} />
      <Animated.View
        key={isChannel ? "channel" : title}
        entering={FadeIn.duration(200)}
        className="absolute"
      >
        <Avatar
          name={title}
          size="header"
          uri={avatarUrl}
          glyph={isChannel ? CHANNEL_GLYPH : undefined}
        />
      </Animated.View>
    </View>
  );
}

/**
 * The name in a glass capsule with a chevron, tucked under the photo. The
 * name fades in when it loads after the screen opens, and the glass
 * materializes around it (glass can't fade; see `GlassSurface`).
 */
function NameCapsule({
  title,
  affiliated,
  bot,
  pressed,
}: {
  title: string;
  affiliated: boolean;
  bot: boolean;
  pressed: boolean;
}) {
  if (title === "") return null;
  return (
    <GlassSurface
      materialize
      className="rounded-full"
      style={{ height: CAPSULE, marginTop: -CAPSULE_OVERLAP, maxWidth: 220 }}
    >
      <Animated.View entering={FadeIn.duration(200)} className="flex-1">
        <View
          className="flex-1 flex-row items-center gap-1 px-2.5"
          style={{ opacity: pressed ? 0.7 : 1 }}
        >
          <Text
            numberOfLines={1}
            className="text-footnote text-foreground shrink font-semibold"
          >
            {title}
          </Text>
          {affiliated && <AffiliatedBadge size={12} />}
          {bot && <BotLabel />}
          <SymbolIcon
            name={{ android: "chevron_right", ios: "chevron.right" }}
            size={9}
            weight="bold"
            tintColorClassName="accent-muted"
          />
        </View>
      </Animated.View>
    </GlassSurface>
  );
}

/**
 * iMessage's conversation header: a floating glass back button, the photo
 * and name centered under the Dynamic Island, and an info button. Messages
 * scroll up behind it, under the glass. Anything that loads later fades
 * in; what is known when the screen opens shows right away.
 */
export function ConversationHeader({
  title,
  kind,
  avatarUrl,
  affiliated = false,
  bot = false,
  onOpenInfo,
}: {
  title: string;
  kind?: ConversationKind;
  /** The other person's photo in a direct conversation. */
  avatarUrl: string | null;
  /** Whether the other person in a direct conversation is verified. */
  affiliated?: boolean;
  /** Whether the other account in a direct conversation is a bot. */
  bot?: boolean;
  /** Omitted when there is nothing to show, such as a missing conversation. */
  onOpenInfo?: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <>
      <TopEdge />
      <HeaderOfflinePill height={CONVERSATION_HEADER_HEIGHT} />
      <LayoutAnimationConfig skipEntering>
        <View
          // Drags between the buttons still scroll the messages beneath.
          pointerEvents="box-none"
          className="absolute right-0 left-0 flex-row items-start justify-between px-4"
          style={{ top: insets.top }}
        >
          <View style={{ marginTop: (AVATAR - BUTTON) / 2 }}>
            <GlassCircleButton
              icon={{ android: "arrow_back", ios: "chevron.left" }}
              label="Back"
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace("/");
              }}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}, details`}
            disabled={onOpenInfo === undefined}
            onPress={onOpenInfo}
            className="items-center"
          >
            {({ pressed }) => (
              // Dims what's on the glass, not the glass itself, which a
              // parent's opacity breaks (see `GlassSurface`).
              <>
                <View style={{ opacity: pressed ? 0.7 : 1 }}>
                  <HeaderAvatar
                    title={title}
                    kind={kind}
                    avatarUrl={avatarUrl}
                  />
                </View>
                <NameCapsule
                  title={title}
                  affiliated={affiliated}
                  bot={bot}
                  pressed={pressed}
                />
              </>
            )}
          </Pressable>
          <View style={{ marginTop: (AVATAR - BUTTON) / 2, width: BUTTON }}>
            {onOpenInfo !== undefined && (
              <GlassCircleButton
                icon={{ android: "info", ios: "info" }}
                label="Details"
                onPress={onOpenInfo}
              />
            )}
          </View>
        </View>
      </LayoutAnimationConfig>
    </>
  );
}
