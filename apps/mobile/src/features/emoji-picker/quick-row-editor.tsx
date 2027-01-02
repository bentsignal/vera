import type { SharedValue } from "react-native-reanimated";
import { Pressable, Text, View } from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import type { Picked } from "./emoji-catalog";
import type { useQuickReactions } from "./quick-reactions";
import { GesturePressable } from "~/components/gesture-pressable";
import { SymbolIcon } from "~/components/symbol-icon";
import { moved } from "~/lib/moved";
import { lightImpact, selectionTick } from "~/lib/native-extras";
import { emojiLabel, emojiToken, pickedOf } from "./custom-emoji";
import { ReactionEmoji } from "./reaction-emoji";
import { slotAt, slotPosition } from "./reorder";

// Your quick reactions while editing them: hold one and drag it to move
// it, or tap its minus to take it out. Every emoji sits at its slot by a
// transform, so a drag moves the rest aside on the UI thread. Every change
// is shown there first (`useEditedQuick`), and the rest slide into place
// at once rather than after the picker has redrawn.

const CELL = 44;
/** Moves start at once and slow into place, so a gap closes as it opens. */
const SETTLE = { duration: 200, easing: Easing.out(Easing.cubic) };
/** The editor's space either side. */
const INSET = 16;

/** A drag in progress, or a change being saved; shared by every cell. */
interface Drag {
  /** The emoji being dragged, or null. */
  readonly key: SharedValue<string | null>;
  readonly x: SharedValue<number>;
  readonly y: SharedValue<number>;
  /**
   * The order shown while dragging, and after a change until the saved
   * order comes back as `keys`; null otherwise.
   */
  readonly order: SharedValue<readonly string[] | null>;
  /** The order `keys` had when the drag or change started. */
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
      accessibilityLabel={`Remove ${emojiLabel(emoji)}`}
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
    if (dragging) {
      return {
        opacity: 1,
        transform: [
          { translateX: drag.x.value },
          { translateY: drag.y.value },
          { scale: withSpring(1.2) },
        ],
        zIndex: 1,
      };
    }
    // While dragging, and after a change until the saved order arrives
    // (and once it matches), the changed order; then the saved one.
    const changed = drag.order.value;
    const showing =
      changed !== null &&
      (drag.key.value !== null ||
        drag.from.value === saved ||
        changed.join(" ") === saved)
        ? changed
        : keys;
    const index = showing.indexOf(emoji);
    const slot = slotPosition(Math.max(0, index), columns, CELL);
    // A new cell starts in its slot (an animation's first frame is its
    // end), so nothing flies in as the editor opens or one is added.
    return {
      // Taken out, until the cell goes.
      opacity: index === -1 ? 0 : 1,
      transform: [
        { translateX: withTiming(slot.x, SETTLE) },
        { translateY: withTiming(slot.y, SETTLE) },
        { scale: withSpring(1) },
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
        <ReactionEmoji token={emoji} size={28} />
        <RemoveBadge emoji={emoji} onPress={onRemove} />
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * Your quick reactions, with changes to them shown in the editor at once:
 * `set` puts the new order on the UI thread before saving it, so the editor
 * moves before the picker has redrawn.
 */
export function useEditedQuick(quick: ReturnType<typeof useQuickReactions>) {
  const drag = {
    from: useSharedValue(""),
    key: useSharedValue<string | null>(null),
    order: useSharedValue<readonly string[] | null>(null),
    x: useSharedValue(0),
    y: useSharedValue(0),
  } satisfies Drag;
  const saved = quick.reactions.map(emojiToken).join(" ");
  return {
    ...quick,
    drag,
    set: (next: readonly Picked[]) => {
      drag.from.set(saved);
      drag.order.set(next.map(emojiToken));
      // Back to the saved order, which is the old one again.
      quick.set(next, () => drag.order.set(null));
    },
  };
}

type EditedQuick = ReturnType<typeof useEditedQuick>;

/** Your quick reactions, to drag into order and take out. */
function QuickRowEditor({
  quick,
  width,
}: {
  quick: EditedQuick;
  width: number;
}) {
  const keys = quick.reactions.map(emojiToken);
  const columns = Math.max(1, Math.floor(width / CELL));
  const rows = Math.max(1, Math.ceil(keys.length / columns));
  return (
    // Its own height: by default it fills (flex: 1), which in the sheet's
    // header is nothing.
    <GestureHandlerRootView style={{ height: rows * CELL }}>
      <View accessibilityLabel="Quick reactions" className="flex-1">
        {keys.map((emoji) => (
          <QuickCell
            key={emoji}
            emoji={emoji}
            keys={keys}
            columns={columns}
            drag={quick.drag}
            onMove={(order) => quick.set(order.map(pickedOf))}
            onRemove={() => {
              selectionTick();
              quick.set(quick.reactions.filter((each) => each.emoji !== emoji));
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
  quick,
  width,
  onDone,
}: {
  quick: EditedQuick;
  /** The picker's width. */
  width: number;
  onDone: () => void;
}) {
  return (
    <View className="pb-3" style={{ paddingHorizontal: INSET }}>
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
        {/* Laid out from the picker's width, so the emoji are there the
            moment the editor opens rather than a frame after. */}
        <QuickRowEditor quick={quick} width={width - INSET * 2} />
      </View>
    </View>
  );
}
