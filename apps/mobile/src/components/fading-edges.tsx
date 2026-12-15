import type { ReactNode } from "react";
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleProp,
  ViewStyle,
} from "react-native";
import { useRef, useState } from "react";
import { Platform, View } from "react-native";
import { requireNativeView, requireOptionalNativeModule } from "expo";

interface NativeProps {
  horizontal: boolean;
  // Not `start` and `end`, which React Native reads as layout.
  fadeStart: number;
  fadeEnd: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

// `modules/edge-fade`, iOS only and loaded optionally: builds made before
// it was added cut a list off at its edges instead.
const NativeEdgeFade =
  Platform.OS === "ios" && requireOptionalNativeModule("VeraEdgeFade") !== null
    ? requireNativeView<NativeProps>("VeraEdgeFade")
    : null;

/**
 * Fades the list inside out at its edges, with a gradient to clear,
 * where there's more to scroll to: a mask, so it works over any
 * background, glass included. `start` and `end` are the fades' lengths
 * (0 for none). On Android the list fades itself: spread
 * `useFadingEdgeLength` on it too.
 */
export function FadingEdges({
  horizontal = false,
  start,
  end = 0,
  style,
  children,
}: {
  horizontal?: boolean;
  start: number;
  end?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  if (NativeEdgeFade === null) return <View style={style}>{children}</View>;
  return (
    <NativeEdgeFade
      horizontal={horizontal}
      fadeStart={start}
      fadeEnd={end}
      style={style}
    >
      {children}
    </NativeEdgeFade>
  );
}

/**
 * Android's half of `FadingEdges`, to spread on the list. React Native
 * fades an edge at full strength wherever the list is scrolled, over the
 * first row at the top too, so this sizes each fade by how far there is
 * to scroll that way: none at the very start, the whole `start` once the
 * list has scrolled that far.
 */
export function useFadingEdgeLength({
  horizontal = false,
  start,
  end = 0,
}: {
  horizontal?: boolean;
  start: number;
  end?: number;
}) {
  const [edges, setEdges] = useState({ end: 0, start: 0 });
  const metrics = useRef({ content: 0, offset: 0, viewport: 0 });

  function update(next: Partial<typeof metrics.current>) {
    Object.assign(metrics.current, next);
    const { content, offset, viewport } = metrics.current;
    const fades = {
      end: Math.round(clamp(content - viewport - offset, end)),
      start: Math.round(clamp(offset, start)),
    };
    setEdges((now) =>
      now.start === fades.start && now.end === fades.end ? now : fades,
    );
  }

  if (Platform.OS !== "android") return {};
  return {
    fadingEdgeLength: edges,
    scrollEventThrottle: 16,
    onScroll: ({
      nativeEvent: { contentOffset, contentSize, layoutMeasurement },
    }: NativeSyntheticEvent<NativeScrollEvent>) =>
      update(
        horizontal
          ? {
              content: contentSize.width,
              offset: contentOffset.x,
              viewport: layoutMeasurement.width,
            }
          : {
              content: contentSize.height,
              offset: contentOffset.y,
              viewport: layoutMeasurement.height,
            },
      ),
    onContentSizeChange: (width: number, height: number) =>
      update({ content: horizontal ? width : height }),
    onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
      update({ viewport: horizontal ? layout.width : layout.height }),
  };
}

function clamp(value: number, most: number) {
  return Math.min(Math.max(value, 0), most);
}
