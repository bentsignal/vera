import type { SharedValue } from "react-native-reanimated";
import { View } from "react-native";
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
} from "react-native-reanimated";
import Svg, { Circle, Rect } from "react-native-svg";

// Development only, for choosing how a send shows its progress (the
// `/dev-send-progress` screen). One progress covers the whole send:
// coming down from iCloud, shrinking, then uploading. Remove with the
// screen once a style is chosen.

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

export type ProgressStyle = "bar" | "pie" | "reveal" | "ring" | "trace";

export const STYLES = [
  { key: "bar", name: "1. Edge bar" },
  { key: "ring", name: "2. Ring" },
  { key: "reveal", name: "3. Reveal" },
  { key: "trace", name: "4. Border trace" },
  { key: "pie", name: "5. Corner pie" },
] as const satisfies readonly { key: ProgressStyle; name: string }[];

export interface ProgressProps {
  readonly accent: string;
  readonly height: number;
  /** A photo or video (over the picture), or a file card. */
  readonly media: boolean;
  readonly progress: SharedValue<number>;
  readonly radius: number;
  readonly width: number;
}

/** A thin bar along the bottom edge that fills left to right. */
function EdgeBar({ accent, media, progress }: ProgressProps) {
  const fill = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.value }],
  }));
  return (
    <View
      pointerEvents="none"
      className="absolute inset-x-0 bottom-0 h-[3px]"
      style={{ backgroundColor: media ? "rgba(0,0,0,0.25)" : "transparent" }}
    >
      <Animated.View
        className="h-full w-full"
        style={[
          {
            backgroundColor: media ? "#ffffff" : accent,
            transformOrigin: "left",
          },
          fill,
        ]}
      />
    </View>
  );
}

/** A ring in the middle that closes as it goes, over a dimmed picture. */
function Ring({ accent, media, progress }: ProgressProps) {
  const size = media ? 44 : 30;
  const stroke = media ? 4 : 3;
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const arc = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - progress.value),
  }));
  const color = media ? "#ffffff" : accent;
  return (
    <View
      pointerEvents="none"
      className={
        media
          ? "absolute inset-0 items-center justify-center bg-black/25"
          : "absolute top-0 bottom-0 left-3 justify-center"
      }
    >
      <Svg
        width={size}
        height={size}
        style={{ transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeOpacity={0.3}
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={length}
          animatedProps={arc}
          fill="none"
        />
      </Svg>
    </View>
  );
}

/**
 * The picture starts dimmed and clears from left to right; a file card
 * fills with a tint the same way.
 */
function Reveal({ accent, media, progress }: ProgressProps) {
  const shade = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 - progress.value }],
  }));
  const tint = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.value }],
  }));
  return media ? (
    <Animated.View
      pointerEvents="none"
      className="absolute inset-0 bg-black/45"
      style={[{ transformOrigin: "right" }, shade]}
    />
  ) : (
    <Animated.View
      pointerEvents="none"
      className="absolute inset-0"
      style={[
        { backgroundColor: accent, opacity: 0.18, transformOrigin: "left" },
        tint,
      ]}
    />
  );
}

/** A line that traces the outline, clockwise from the top left. */
function Trace({
  accent,
  height,
  media,
  progress,
  radius,
  width,
}: ProgressProps) {
  const inset = 1.5;
  const w = width - inset * 2;
  const h = height - inset * 2;
  const r = Math.max(0, radius - inset);
  const length = 2 * (w + h) - (8 - 2 * Math.PI) * r;
  const line = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - progress.value),
  }));
  return (
    <Svg
      pointerEvents="none"
      width={width}
      height={height}
      style={{ position: "absolute" }}
    >
      <AnimatedRect
        x={inset}
        y={inset}
        width={w}
        height={h}
        rx={r}
        stroke={media ? "#ffffff" : accent}
        strokeWidth={3}
        strokeDasharray={length}
        animatedProps={line}
        fill="none"
      />
    </Svg>
  );
}

/** A small pie in the corner that fills like a clock. */
function Pie({ accent, media, progress }: ProgressProps) {
  const size = 22;
  const radius = size / 4;
  const length = 2 * Math.PI * radius;
  const slice = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - progress.value),
  }));
  const color = media ? "#ffffff" : accent;
  return (
    <View
      pointerEvents="none"
      className={
        media
          ? "absolute right-2 bottom-2 rounded-full bg-black/35 p-1"
          : "absolute top-0 right-3 bottom-0 justify-center"
      }
    >
      <Svg
        width={size}
        height={size}
        style={{ transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={size / 2 - 1}
          stroke={color}
          strokeWidth={1.5}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={radius * 2}
          strokeDasharray={length}
          animatedProps={slice}
          fill="none"
        />
      </Svg>
    </View>
  );
}

/** The progress overlay for `style`. */
export function SendProgress({
  style,
  ...props
}: ProgressProps & { readonly style: ProgressStyle }) {
  switch (style) {
    case "bar":
      return <EdgeBar {...props} />;
    case "ring":
      return <Ring {...props} />;
    case "reveal":
      return <Reveal {...props} />;
    case "trace":
      return <Trace {...props} />;
    case "pie":
      return <Pie {...props} />;
  }
}
