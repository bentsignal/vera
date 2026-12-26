import type { ReactNode } from "react";
import type { GestureType } from "react-native-gesture-handler";
import type { AnimatedRef, SharedValue } from "react-native-reanimated";
import { View } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import Animated, {
  measure,
  scrollTo,
  useAnimatedReaction,
  useAnimatedStyle,
  useFrameCallback,
  useScrollOffset,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { moved } from "~/lib/moved";

/** How close to the list's edge a drag scrolls it, and how fast at most. */
const EDGE = 96;
const EDGE_SPEED = 12;

/** What a drag shares with the rows and the scrolling. */
interface Drag {
  /** The row being dragged. */
  id: string | null;
  /** The finger's place on screen, and where its row was picked up. */
  fingerY: number;
  pickedUpY: number;
  pickedUpTop: number;
  pickedUpScroll: number;
}

const IDLE = {
  fingerY: 0,
  id: null,
  pickedUpScroll: 0,
  pickedUpTop: 0,
  pickedUpY: 0,
} satisfies Drag;

/**
 * Rows of one height, dragged into order by the handle each draws
 * (`renderRow`'s gesture goes on it). A drag near the top or bottom of
 * `scrollable`, the screen's scroll view, scrolls it. Android only: iOS
 * lists reorder themselves.
 */
export function DragList({
  ids,
  onReorder,
  onPickUp,
  renderRow,
  rowHeight,
  gap,
  bottomInset,
  scrollable,
}: {
  ids: readonly string[];
  onReorder: (ids: readonly string[], movedId: string) => void;
  onPickUp: () => void;
  renderRow: (index: number, handle: GestureType) => ReactNode;
  rowHeight: number;
  gap: number;
  /** How much of the bottom of `scrollable` is covered, as by the tab bar. */
  bottomInset: number;
  scrollable: AnimatedRef<Animated.ScrollView>;
}) {
  const stride = rowHeight + gap;
  const order = useSharedValue(ids);
  const drag = useSharedValue<Drag>(IDLE);
  const scroll = useScrollOffset(scrollable);

  // A new order, or a row added or gone. After a drop it's the order the
  // rows are already in, so nothing moves.
  useAnimatedReaction(
    () => ids.join("\n"),
    () => {
      if (drag.value.id === null) order.set(ids);
    },
    [ids],
  );

  /** Moves the dragged row to the place it's over. */
  function follow() {
    "worklet";
    const { id } = drag.value;
    if (id === null) return;
    const over = Math.round(topOf(drag.value, scroll.value) / stride);
    const to = Math.max(0, Math.min(ids.length - 1, over));
    const at = order.value.indexOf(id);
    if (to !== at) order.set(moved(order.value, at, to));
  }

  useFrameCallback(() => {
    if (drag.value.id === null) return;
    const list = measure(scrollable);
    if (list === null) return;
    const speed = edgeSpeed(
      drag.value.fingerY - list.pageY,
      list.height - bottomInset,
    );
    if (speed === 0) return;
    scrollTo(scrollable, 0, Math.max(0, scroll.value + speed), false);
    follow();
  });

  function drop(movedId: string, next: readonly string[]) {
    if (next.some((id, index) => id !== ids[index])) onReorder(next, movedId);
  }

  function handleFor(id: string) {
    return Gesture.Pan()
      .minDistance(0)
      .shouldCancelWhenOutside(false)
      .onStart((event) => {
        drag.set({
          fingerY: event.absoluteY,
          id,
          pickedUpScroll: scroll.value,
          pickedUpTop: order.value.indexOf(id) * stride,
          pickedUpY: event.absoluteY,
        });
        scheduleOnRN(onPickUp);
      })
      .onUpdate((event) => {
        if (drag.value.id !== id) return;
        drag.set({ ...drag.value, fingerY: event.absoluteY });
        follow();
      })
      .onFinalize(() => {
        if (drag.value.id !== id) return;
        drag.set(IDLE);
        scheduleOnRN(drop, id, order.value);
      });
  }

  return (
    <View style={{ height: ids.length * stride - gap }}>
      {ids.map((id, index) => (
        <DragRow
          key={id}
          drag={drag}
          height={rowHeight}
          id={id}
          index={index}
          order={order}
          scroll={scroll}
          stride={stride}
        >
          {renderRow(index, handleFor(id))}
        </DragRow>
      ))}
    </View>
  );
}

/** Where the dragged row's top is in the list, under the finger. */
function topOf(drag: Drag, scroll: number) {
  "worklet";
  return (
    drag.pickedUpTop +
    (drag.fingerY - drag.pickedUpY) +
    (scroll - drag.pickedUpScroll)
  );
}

/** How far to scroll a frame, for a finger `y` down a list. */
function edgeSpeed(y: number, height: number) {
  "worklet";
  if (y < EDGE) return -EDGE_SPEED * Math.min(1, (EDGE - y) / EDGE);
  const below = y - (height - EDGE);
  return below > 0 ? EDGE_SPEED * Math.min(1, below / EDGE) : 0;
}

function DragRow({
  children,
  drag,
  height,
  id,
  index,
  order,
  scroll,
  stride,
}: {
  children: ReactNode;
  drag: SharedValue<Drag>;
  height: number;
  id: string;
  /** Its place until `order` has it. */
  index: number;
  order: SharedValue<readonly string[]>;
  scroll: SharedValue<number>;
  stride: number;
}) {
  const style = useAnimatedStyle(() => {
    const dragged = drag.value.id === id;
    const at = order.value.indexOf(id);
    const top = (at === -1 ? index : at) * stride;
    return {
      // Android keeps the shadow if it's set to none.
      boxShadow: `0 4px 16px rgba(0, 0, 0, ${dragged ? 0.2 : 0})`,
      transform: [
        {
          translateY: dragged
            ? topOf(drag.value, scroll.value)
            : withTiming(top, { duration: 180 }),
        },
        { scale: withTiming(dragged ? 1.03 : 1, { duration: 120 }) },
      ],
      zIndex: dragged ? 1 : 0,
    };
  });
  return (
    <Animated.View
      style={[
        { borderRadius: 16, height, left: 0, position: "absolute", right: 0 },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}
