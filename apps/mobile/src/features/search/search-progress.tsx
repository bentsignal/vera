import { Platform, useWindowDimensions } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Let ordinary requests finish without flashing an indicator. The delay
// starts after the debounce and never holds up results.
const SHOW_AFTER_MS = 450;

// Two copies of the same gradient make a seamless loop over one screen.
const BAND =
  "linear-gradient(90deg, #4389fa 0%, #27c7bc 17%, #8668fa 33%, #4389fa 50%, #27c7bc 67%, #8668fa 83%, #4389fa 100%)";

export function SearchProgress({
  searching,
  underStatusBar = false,
}: {
  searching: boolean;
  underStatusBar?: boolean;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  // Translating the gradient dropped frames on Android. Fade it in place there.
  const moving = Platform.OS === "ios" && !reduced;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: underStatusBar && Platform.OS === "ios" ? insets.top : 0,
        height: 2,
        overflow: "hidden",
        experimental_backgroundImage: moving ? undefined : BAND,
        opacity: searching ? 1 : 0,
        transitionProperty: "opacity",
        transitionDelay: searching ? SHOW_AFTER_MS : 0,
        transitionDuration: 160,
      }}
    >
      {moving && (
        <Animated.View
          style={{
            width: width * 2,
            height: 2,
            experimental_backgroundImage: BAND,
            animationName: {
              from: { transform: [{ translateX: -width }] },
              to: { transform: [{ translateX: 0 }] },
            },
            animationDuration: 1600,
            animationIterationCount: "infinite",
            animationTimingFunction: "linear",
            animationPlayState: searching ? "running" : "paused",
          }}
        />
      )}
    </Animated.View>
  );
}
