import type { Channel } from "@decentralized-convex/messages";
import type { ReactNode } from "react";
import { Pressable, Text, useColorScheme, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedRef } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMaterialColors } from "@expo/ui/jetpack-compose";
import { useCSSVariable } from "uniwind";

import type { ArrangeListProps } from "./arrange-list-types";
import { Avatar } from "~/components/avatar";
import { DragList } from "~/components/drag-list";
import { NativeHost } from "~/components/native-host";
import { SymbolIcon } from "~/components/symbol-icon";
import { ANDROID_TAB_BAR } from "~/components/tab-bar";
import { impact } from "~/lib/native-extras";

/**
 * Android `ArrangeList`: React Native rows drawn like the Material list
 * around them, since Compose's lists can't be reordered.
 */
export function ArrangeList({
  header,
  items,
  onMore,
  onReorder,
  others = [],
  pins,
}: ArrangeListProps) {
  const colors = useFormColors();
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom + ANDROID_TAB_BAR;
  const scrollable = useAnimatedRef<Animated.ScrollView>();
  return (
    <Animated.ScrollView
      ref={scrollable}
      style={{ backgroundColor: colors.surface, flex: 1 }}
      contentContainerStyle={{ gap: SECTION_GAP, padding: 16 }}
    >
      {header !== undefined && (
        <NativeHost matchContents={{ vertical: true }}>{header}</NativeHost>
      )}
      {items.length > 0 && (
        <DragList
          bottomInset={bottomInset}
          gap={ROW_GAP}
          ids={items.map((channel) => channel.conversationId)}
          onPickUp={impact}
          onReorder={onReorder}
          rowHeight={ROW_HEIGHT}
          scrollable={scrollable}
          renderRow={(index, handle) => {
            const channel = items[index];
            return (
              channel !== undefined && (
                <Row
                  channel={channel}
                  color={colors.surfaceContainer}
                  ends={endsOf(index, items.length)}
                  pins={pins}
                >
                  <GestureDetector gesture={handle}>
                    <View
                      accessibilityLabel={`Move ${channel.name}`}
                      className="-m-4 p-4"
                      collapsable={false}
                    >
                      <SymbolIcon
                        name={{
                          android: "drag_handle",
                          ios: "line.3.horizontal",
                        }}
                        size={24}
                        tintColorClassName="accent-muted"
                      />
                    </View>
                  </GestureDetector>
                </Row>
              )
            );
          }}
        />
      )}
      {others.length > 0 && (
        <View style={{ gap: ROW_GAP }}>
          {others.map((channel, index) => (
            <Row
              key={channel.conversationId}
              channel={channel}
              color={colors.surfaceContainer}
              ends={endsOf(index, others.length)}
              pins={pins}
            />
          ))}
        </View>
      )}
      {onMore !== undefined && (
        <Pressable
          accessibilityRole="button"
          className="items-center p-2"
          onPress={onMore}
        >
          <Text className="text-body text-accent">Show More</Text>
        </Pressable>
      )}
      {/* Keeps the end clear of the tab bar, less the gap above this. */}
      <View style={{ height: bottomInset - SECTION_GAP }} />
    </Animated.ScrollView>
  );
}

/** Between sections, as in `FieldList`. */
const SECTION_GAP = 24;
/** Between rows, as in `FieldGroup.Section`. */
const ROW_GAP = 2;
const ROW_HEIGHT = 72;

/** The form's Material colors (see `useFormBackground`). */
function useFormColors() {
  const accent = useCSSVariable("--color-accent");
  const scheme = useColorScheme();
  return useMaterialColors({
    colorScheme: scheme === "dark" ? "dark" : "light",
    seedColor: typeof accent === "string" ? accent : undefined,
  });
}

/** Whether a row is at its card's top and bottom, where it's rounder. */
function endsOf(index: number, count: number) {
  return { bottom: index === count - 1, top: index === 0 };
}

/** A channel, after its plus (the whole row adds it) or minus. */
function Row({
  channel,
  children,
  color,
  ends,
  pins,
}: Pick<ArrangeListProps, "pins"> & {
  channel: Channel;
  /** At the row's end. */
  children?: ReactNode;
  color: string;
  ends: ReturnType<typeof endsOf>;
}) {
  const pinned = pins?.isPinned(channel) === true;
  function toggle() {
    pins?.onToggle(channel);
  }
  const top = ends.top ? 20 : 4;
  const bottom = ends.bottom ? 20 : 4;
  return (
    <Pressable
      android_ripple={{ foreground: true }}
      className="flex-row items-center gap-4 overflow-hidden px-8"
      disabled={pins === undefined || pinned}
      style={{
        backgroundColor: color,
        height: ROW_HEIGHT,
        borderBottomLeftRadius: bottom,
        borderBottomRightRadius: bottom,
        borderTopLeftRadius: top,
        borderTopRightRadius: top,
      }}
      onPress={toggle}
    >
      {pins !== undefined && (
        <Pressable
          accessibilityLabel={`${pinned ? "Unpin" : "Pin"} ${channel.name}`}
          accessibilityRole="button"
          hitSlop={12}
          onPress={toggle}
        >
          <SymbolIcon
            name={{
              android: pinned ? "do_not_disturb_on" : "add_circle",
              ios: "circle",
            }}
            size={24}
            tintColorClassName={pinned ? "accent-destructive" : "accent-accent"}
          />
        </Pressable>
      )}
      <Avatar channel name={channel.name} size="sm" uri={channel.photoUrl} />
      <Text className="text-foreground flex-1 text-[14px]" numberOfLines={1}>
        {channel.name}
      </Text>
      {children}
    </Pressable>
  );
}
