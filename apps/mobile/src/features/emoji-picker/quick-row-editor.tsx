import type { SharedValue } from "react-native-reanimated";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import type { Picked } from "./emoji-catalog";
import { Emoji } from "~/components/emoji";
import { GesturePressable } from "~/components/gesture-pressable";
import { SymbolIcon } from "~/components/symbol-icon";
import { lightImpact, selectionTick } from "~/lib/native-extras";
import { moved, slotAt, slotPosition } from "./reorder";

// Your quick reactions while editing them: hold one and drag it to move
// it, or tap its minus to take it out. Every emoji sits at its slot by a
// transform, so a drag moves the rest aside on the UI thread and the new
// order is already in place when it's saved.

const CELL = 44;
const SETTLE = { duration: 180 };

/** A drag in progress, shared by every cell. */
interface Drag {
  /** The emoji being dragged, or null. */
  readonly key: SharedValue<string | null>;
  readonly x: SharedValue<number>;
  readonly y: SharedValue<number>;
  /**
   * The order shown while dragging, and after a drop until the saved order
   * comes back as `keys`; null otherwise.
   */
  readonly order: SharedValue<readonly string[] | null>;
  /** The order `keys` had when the drag started. */
  readonly from: SharedValue<string>;
}

/** The minus on an emoji's corner, which takes it out. */
function RemoveBadge({
  emoji,
  onPress,
}: {
  emoji: string;
  onPress: () => void;
}) {
  return (
    <GesturePressable
      accessibilityRole="button"
      accessibilityLabel={`Remove ${emoji}`}
      hitSlop={6}
      onPress={onPress}
      className="bg-muted absolute top-0 right-0 h-[18px] w-[18px] items-center justify-center rounded-full"
    >
      <SymbolIcon
        name={{ android: "remove", ios: "minus" }}
        size={10}
        weight="bold"
        tintColorClassName="accent-background"
      />
    </GesturePressable>
  );
}

/** Where one emoji sits: its slot, or under your finger while dragged. */
function useCellStyle(
  emoji: string,
  keys: readonly string[],
  columns: number,
  drag: Drag,
) {
  const saved = keys.join(" ");
  return useAnimatedStyle(() => {
    const dragging = drag.key.value === emoji;
    // While dragging, and after a drop until the saved order arrives, the
    // drag's order; then the saved one, which matches it.
    const moving =
      drag.order.value !== null &&
      (drag.key.value !== null || drag.from.value === saved);
    const order = moving ? (drag.order.value ?? keys) : keys;
    const slot = slotPosition(order.indexOf(emoji), columns, CELL);
    // Only a drag slides things; otherwise each sits in its slot, so nothing
    // flies in as the editor opens or one is added.
    if (dragging) {
      return {
        transform: [
          { translateX: drag.x.value },
          { translateY: drag.y.value },
          { scale: withSpring(1.2) },
        ],
        zIndex: 1,
      };
    }
    return {
      transform: [
        { translateX: moving ? withTiming(slot.x, SETTLE) : slot.x },
        { translateY: moving ? withTiming(slot.y, SETTLE) : slot.y },
        { scale: moving ? withSpring(1) : 1 },
      ],
      zIndex: 0,
    };
  });
}

function QuickCell({
  emoji,
  keys,
  columns,
  drag,
  onMove,
  onRemove,
}: {
  emoji: string;
  /** Every emoji in their saved order. */
  keys: readonly string[];
  columns: number;
  drag: Drag;
  onMove: (order: readonly string[]) => void;
  onRemove: () => void;
}) {
  const saved = keys.join(" ");
  const style = useCellStyle(emoji, keys, columns, drag);
  const count = keys.length;
  const pan = Gesture.Pan()
    .activateAfterLongPress(220)
    .onStart(() => {
      const start = slotPosition(keys.indexOf(emoji), columns, CELL);
      drag.from.set(saved);
      drag.order.set(keys);
      drag.x.set(start.x);
      drag.y.set(start.y);
      drag.key.set(emoji);
      scheduleOnRN(lightImpact);
    })
    .onUpdate((event) => {
      const start = slotPosition(keys.indexOf(emoji), columns, CELL);
      const x = start.x + event.translationX;
      const y = start.y + event.translationY;
      drag.x.set(x);
      drag.y.set(y);
      const current = drag.order.value ?? keys;
      const to = slotAt(x + CELL / 2, y + CELL / 2, {
        cell: CELL,
        columns,
        count,
      });
      const at = current.indexOf(emoji);
      if (to !== at) {
        drag.order.set(moved(current, at, to));
        scheduleOnRN(selectionTick);
      }
    })
    .onFinalize(() => {
      if (drag.key.value !== emoji) return;
      const order = drag.order.value ?? keys;
      drag.key.set(null);
      if (order.join(" ") !== saved) scheduleOnRN(onMove, order);
    });
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        className="absolute items-center justify-center"
        style={[{ height: CELL, left: 0, top: 0, width: CELL }, style]}
      >
        <Emoji emoji={emoji} size={28} />
        <RemoveBadge emoji={emoji} onPress={onRemove} />
      </Animated.View>
    </GestureDetector>
  );
}

/** Your quick reactions, to drag into order and take out. */
export function QuickRowEditor({
  reactions,
  onChange,
}: {
  reactions: readonly Picked[];
  /** Saves them; `onFailed` runs if that fails. */
  onChange: (next: readonly Picked[], onFailed?: () => void) => void;
}) {
  const [width, setWidth] = useState(0);
  const drag = {
    from: useSharedValue(""),
    key: useSharedValue<string | null>(null),
    order: useSharedValue<readonly string[] | null>(null),
    x: useSharedValue(0),
    y: useSharedValue(0),
  } satisfies Drag;
  const keys = reactions.map((reaction) => reaction.emoji);
  const columns = Math.max(1, Math.floor(width / CELL));
  const rows = Math.max(1, Math.ceil(keys.length / columns));
  return (
    // Its own height: by default it fills (flex: 1), which in the sheet's
    // header is nothing.
    <GestureHandlerRootView style={{ height: rows * CELL }}>
      <View
        accessibilityLabel="Quick reactions"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        className="flex-1"
      >
        {width > 0 &&
          keys.map((emoji) => (
            <QuickCell
              key={emoji}
              emoji={emoji}
              keys={keys}
              columns={columns}
              drag={drag}
              onMove={(order) =>
                onChange(
                  order.map((each) => ({ emoji: each })),
                  // Back to the saved order, which is the old one again.
                  () => drag.order.set(null),
                )
              }
              onRemove={() => {
                selectionTick();
                onChange(reactions.filter((each) => each.emoji !== emoji));
              }}
            />
          ))}
      </View>
    </GestureHandlerRootView>
  );
}

/**
 * Editing your quick reactions, above the picker: a title and Done, then
 * the row itself. Emoji tapped in the picker meanwhile go in or come out.
 */
export function QuickRowEditing({
  reactions,
  onChange,
  onDone,
}: {
  reactions: readonly Picked[];
  onChange: (next: readonly Picked[], onFailed?: () => void) => void;
  onDone: () => void;
}) {
  return (
    <View className="px-4 pb-3">
      <View className="h-9 flex-row items-center justify-between">
        <Text
          accessibilityRole="header"
          className="text-headline text-foreground font-semibold"
        >
          Quick Reactions
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={onDone}
          hitSlop={8}
          className="bg-accent h-8 justify-center rounded-full px-4"
        >
          <Text className="text-subhead text-on-accent font-semibold">
            Done
          </Text>
        </Pressable>
      </View>
      <View className="pt-2">
        <QuickRowEditor reactions={reactions} onChange={onChange} />
      </View>
    </View>
  );
}
