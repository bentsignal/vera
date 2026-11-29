import type { SharedValue } from "react-native-reanimated";
import { ScrollView, Text, View } from "react-native";
import { useFrameCallback, useSharedValue } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { SymbolView } from "expo-symbols";
import { useCSSVariable } from "uniwind";

import type { ProgressStyle } from "./send-progress-list";
import { STYLES } from "./send-progress-list";
import { SendProgress } from "./send-progress-styles";

// Development only: `/dev-send-progress`, every progress style on a photo,
// a video and a file, in bubbles and stacked, with made-up progress that
// loops. Remove once a style is chosen.

/** A made-up send: iCloud, shrinking, uploading, then a pause. */
const PHASES = [
  { ms: 1500, to: 0.2 },
  { ms: 2000, to: 0.45 },
  { ms: 3000, to: 1 },
  { ms: 1500, to: 1 },
];
const LOOP_MS = PHASES.reduce((total, phase) => total + phase.ms, 0);

function fakeProgress(elapsed: number) {
  "worklet";
  let at = elapsed % LOOP_MS;
  let from = 0;
  for (const phase of PHASES) {
    if (at < phase.ms) return from + (phase.to - from) * (at / phase.ms);
    at -= phase.ms;
    from = phase.to;
  }
  return 1;
}

interface TileProps {
  readonly accent: string;
  readonly progress: SharedValue<number>;
  readonly style: ProgressStyle;
}

function Picture({
  id,
  video,
}: {
  readonly id: string;
  readonly video: boolean;
}) {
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

function MediaTile({
  accent,
  progress,
  style,
  video,
  width,
}: TileProps & { readonly video: boolean; readonly width: number }) {
  const height = 120;
  const radius = 16;
  return (
    <View style={{ borderRadius: radius, height, overflow: "hidden", width }}>
      <Picture id={`${style}-${video ? "v" : "p"}-${width}`} video={video} />
      {video ? (
        <View className="absolute bottom-2 left-2 rounded-full bg-black/45 px-2 py-0.5">
          <Text className="text-caption font-semibold text-white">0:42</Text>
        </View>
      ) : null}
      <SendProgress
        accent={accent}
        height={height}
        media
        progress={progress}
        radius={radius}
        style={style}
        width={width}
      />
    </View>
  );
}

function FileTile({
  accent,
  outgoing,
  progress,
  style,
}: TileProps & { readonly outgoing: boolean }) {
  const width = 240;
  const height = 60;
  const radius = 16;
  const color = outgoing ? "#ffffff" : accent;
  // Room for a ring or pie drawn at the side.
  const left = style === "ring" ? 52 : 12;
  return (
    <View
      className={outgoing ? "bg-bubble-outgoing" : "bg-fill"}
      style={{ borderRadius: radius, height, overflow: "hidden", width }}
    >
      <View
        className="flex-1 flex-row items-center gap-2.5"
        style={{ paddingLeft: left, paddingRight: 44 }}
      >
        {style === "ring" ? null : (
          <SymbolView name="doc.fill" size={26} tintColor={color} />
        )}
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
      <SendProgress
        accent={color}
        height={height}
        media={false}
        progress={progress}
        radius={radius}
        style={style}
        width={width}
      />
    </View>
  );
}

/** One style as a sent message in bubbles: on the right, no name. */
function Bubbles(props: TileProps) {
  return (
    <View className="items-end gap-1.5 px-4">
      <View className="flex-row gap-1.5">
        <MediaTile {...props} video={false} width={150} />
        <MediaTile {...props} video width={150} />
      </View>
      <FileTile {...props} outgoing />
    </View>
  );
}

/** One style as a stacked message: avatar and name, then the content. */
function Stacked(props: TileProps) {
  return (
    <View className="flex-row gap-2.5 px-4">
      <View className="bg-accent size-9 items-center justify-center rounded-full">
        <Text className="text-subhead font-semibold text-white">S</Text>
      </View>
      <View className="flex-1 gap-1.5">
        <Text className="text-subhead text-foreground font-semibold">
          Shawn <Text className="text-caption text-muted font-normal">now</Text>
        </Text>
        <MediaTile {...props} video={false} width={220} />
        <MediaTile {...props} video width={220} />
        <FileTile {...props} outgoing={false} />
      </View>
    </View>
  );
}

function Section({
  layout,
  ...props
}: Omit<TileProps, "style"> & { readonly layout: "bubbles" | "stacked" }) {
  return (
    <View className="gap-6">
      <Text className="text-title text-foreground px-4 font-bold">
        {layout === "bubbles" ? "Bubbles" : "Stacked"}
      </Text>
      {STYLES.map(({ key, name }) => (
        <View key={key} className="gap-2">
          <Text className="text-footnote text-muted px-4 font-semibold uppercase">
            {name}
          </Text>
          {layout === "bubbles" ? (
            <Bubbles {...props} style={key} />
          ) : (
            <Stacked {...props} style={key} />
          )}
        </View>
      ))}
    </View>
  );
}

/** The whole preview: five styles, in bubbles then stacked. */
export function SendProgressPreview() {
  const accentVariable = useCSSVariable("--color-accent");
  const accent =
    typeof accentVariable === "string" ? accentVariable : "#007aff";
  const progress = useSharedValue(0);
  useFrameCallback(({ timeSinceFirstFrame }) => {
    progress.value = fakeProgress(timeSinceFirstFrame);
  });
  return (
    <ScrollView
      className="bg-background flex-1"
      contentContainerClassName="gap-10 py-6"
      contentInsetAdjustmentBehavior="automatic"
    >
      <Text className="text-subhead text-muted px-4">
        One progress for the whole send: coming down from iCloud, shrinking,
        then uploading. The made-up send here loops every 8 seconds.
      </Text>
      <Section accent={accent} layout="bubbles" progress={progress} />
      <Section accent={accent} layout="stacked" progress={progress} />
    </ScrollView>
  );
}
