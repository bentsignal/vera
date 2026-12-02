import type { SharedValue } from "react-native-reanimated";
import { Text, View } from "react-native";
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import { SymbolView } from "expo-symbols";

import type { PieState, PieTiming } from "~/features/messaging/pie-motion";
import { pieLook } from "~/features/messaging/pie-motion";

// Development only: the pieces of `/dev-send-progress` (pie-preview.tsx).
// Remove with the screen.

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const PIE = 24;
const WEDGE = PIE / 4;
const WEDGE_LENGTH = 2 * Math.PI * WEDGE;

export interface PieProps {
  readonly pie: SharedValue<PieState>;
  readonly timing: SharedValue<PieTiming>;
}

/** The corner pie: a badge whose wedge fills, coming and going. */
function Pie({
  color,
  backdrop,
  pie,
  timing,
}: PieProps & { readonly backdrop: boolean; readonly color: string }) {
  const look = useAnimatedStyle(() => {
    const { opacity, scale } = pieLook(pie.value, timing.value);
    return { opacity, transform: [{ scale }] };
  });
  const slice = useAnimatedProps(() => ({
    strokeDashoffset: WEDGE_LENGTH * (1 - pie.value.shown),
  }));
  return (
    <Animated.View
      pointerEvents="none"
      className={backdrop ? "rounded-full bg-black/35 p-1" : undefined}
      style={look}
    >
      <Svg
        width={PIE}
        height={PIE}
        style={{ transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx={PIE / 2}
          cy={PIE / 2}
          r={PIE / 2 - 1}
          stroke={color}
          strokeWidth={1.5}
          fill="none"
        />
        <AnimatedCircle
          cx={PIE / 2}
          cy={PIE / 2}
          r={WEDGE}
          stroke={color}
          strokeWidth={WEDGE * 2}
          strokeDasharray={WEDGE_LENGTH}
          animatedProps={slice}
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
}

function Picture({ id, video }: { id: string; video: boolean }) {
  return (
    <Svg width="100%" height="100%" style={{ position: "absolute" }}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={video ? "#3a1c71" : "#f7971e"} />
          <Stop offset="1" stopColor={video ? "#d76d77" : "#3aa17e"} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
      <Path
        d="M0 120 L50 70 L90 105 L120 80 L160 120 Z"
        fill="rgba(255,255,255,0.35)"
      />
    </Svg>
  );
}

/** A photo or video with its pie in the bottom corner. */
export function MediaTile({
  id,
  video,
  width,
  ...pie
}: PieProps & { id: string; video: boolean; width: number }) {
  return (
    <View style={{ borderRadius: 16, height: 120, overflow: "hidden", width }}>
      <Picture id={id} video={video} />
      {video ? (
        <View className="absolute bottom-2 left-2 rounded-full bg-black/45 px-2 py-0.5">
          <Text className="text-caption font-semibold text-white">0:42</Text>
        </View>
      ) : null}
      <View className="absolute right-2 bottom-2">
        <Pie {...pie} backdrop color="#ffffff" />
      </View>
    </View>
  );
}

/** A file card with its pie at the end. */
export function FileTile({
  accent,
  outgoing,
  ...pie
}: PieProps & { accent: string; outgoing: boolean }) {
  const color = outgoing ? "#ffffff" : accent;
  return (
    <View
      className={outgoing ? "bg-bubble-outgoing" : "bg-fill"}
      style={{ borderRadius: 16, height: 60, width: 240 }}
    >
      <View className="flex-1 flex-row items-center gap-2.5 pr-12 pl-3">
        <SymbolView name="doc.fill" size={26} tintColor={color} />
        <View className="flex-1">
          <Text
            numberOfLines={1}
            className="text-subhead font-semibold"
            style={{ color: outgoing ? "#ffffff" : undefined }}
          >
            Lease agreement.pdf
          </Text>
          <Text
            className="text-caption"
            style={{ color: outgoing ? "rgba(255,255,255,0.75)" : undefined }}
          >
            2.4 MB
          </Text>
        </View>
      </View>
      <View className="absolute top-0 right-3 bottom-0 justify-center">
        <Pie {...pie} backdrop={false} color={color} />
      </View>
    </View>
  );
}
