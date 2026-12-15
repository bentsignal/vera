import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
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
 * (0 for none). On Android the list fades itself: give it
 * `fadingEdgeLength={{ start, end }}` too.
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
