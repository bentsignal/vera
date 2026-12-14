import type { SharedValue } from "react-native-reanimated";
import {
  clamp,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

// Lists whose items fade out at an edge they scroll past, instead of being
// cut off there. Each item fades by its own opacity, so it works over any
// background (glass included), where a gradient would need its color.

/** Where a list is scrolled, on the UI thread. */
export interface ScrollEdges {
  readonly offset: SharedValue<number>;
  /** The list's own length along its axis. */
  readonly size: SharedValue<number>;
  /** Its content's length along its axis. */
  readonly content: SharedValue<number>;
}

/**
 * Tracks a list's scroll for `useEdgeFade`: spread `props` onto an
 * Animated list (FlatList or ScrollView).
 */
export function useScrollEdges(horizontal: boolean) {
  const offset = useSharedValue(0);
  const size = useSharedValue(0);
  const content = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.set(horizontal ? event.contentOffset.x : event.contentOffset.y);
  });
  return {
    edges: { content, offset, size } satisfies ScrollEdges,
    props: {
      onContentSizeChange: (width: number, height: number) => {
        content.set(horizontal ? width : height);
      },
      onLayout: (event: {
        nativeEvent: { layout: { width: number; height: number } };
      }) => {
        const { height, width } = event.nativeEvent.layout;
        size.set(horizontal ? width : height);
      },
      onScroll,
      scrollEventThrottle: 16,
    },
  };
}

/**
 * The opacity of an item at `start`, `length` long, in a list tracked by
 * `useScrollEdges`: where there's more to scroll to past an edge, items
 * there fade out over `fade`, like a gradient to clear (one cut in half
 * at the edge is faint, not sliced). `end: false` fades only the start.
 */
export function useEdgeFade(
  edges: ScrollEdges,
  {
    start,
    length,
    fade,
    end = true,
  }: {
    start: number;
    length: number;
    fade: number;
    end?: boolean;
  },
) {
  return useAnimatedStyle(() => {
    const offset = edges.offset.get();
    const size = edges.size.get();
    const near = start - offset;
    // Faded only where there's more to scroll to, so the first and last
    // items are solid at the ends.
    const before = clamp(offset / fade, 0, 1);
    const after = end
      ? clamp((edges.content.get() - size - offset) / fade, 0, 1)
      : 0;
    // How much of the item shows inside each edge, out of `fade`.
    const startFade = before * (1 - clamp((near + length) / fade, 0, 1));
    const endFade = after * (1 - clamp((size - near) / fade, 0, 1));
    return { opacity: 1 - Math.max(startFade, endFade) };
  });
}
