import type { SharedValue } from "react-native-reanimated";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useFrameCallback, useSharedValue } from "react-native-reanimated";
import { useCSSVariable } from "uniwind";

import type { PieProps } from "./pie-preview-parts";
import type { PieState, PieTiming } from "~/features/messaging/pie-motion";
import {
  DEFAULT_PIE,
  startPie,
  stepPie,
} from "~/features/messaging/pie-motion";
import { FileTile, MediaTile } from "./pie-preview-parts";

// Development only: `/dev-send-progress`, the corner pie a sending photo,
// video or file shows, in bubbles and stacked. Pick how it comes and goes,
// then play a made-up send. Remove before merge.

const VARIANTS = [
  { name: "Fade and grow", timing: DEFAULT_PIE },
  { name: "Fade and shrink", timing: { ...DEFAULT_PIE, outScale: 0.4 } },
  {
    name: "Quick fade",
    timing: { ...DEFAULT_PIE, minSeconds: 0.6, outScale: 1, outSeconds: 0.18 },
  },
  {
    name: "Slow and gentle",
    timing: {
      fillSeconds: 0.9,
      inSeconds: 0.3,
      minSeconds: 1.3,
      outScale: 1.2,
      outSeconds: 0.45,
    },
  },
] as const satisfies readonly { name: string; timing: PieTiming }[];

/** Progress at a time (seconds), and when it ends. */
interface Scenario {
  readonly name: string;
  readonly steps: readonly (readonly [number, number])[];
  readonly end: readonly [number, "failed" | "sent"];
}

const SCENARIOS = [
  { end: [0.2, "sent"], name: "Very fast", steps: [[0.15, 1]] },
  {
    end: [3.1, "sent"],
    name: "Normal",
    steps: Array.from(
      { length: 12 },
      (_, i) => [0.25 * (i + 1), (i + 1) / 12] as const,
    ),
  },
  {
    end: [8.6, "sent"],
    name: "Slow, uneven",
    steps: [
      [1, 0.05],
      [2, 0.1],
      [4.5, 0.45],
      [6, 0.5],
      [7, 0.9],
      [8.5, 1],
    ],
  },
  {
    end: [4, "failed"],
    name: "Fails",
    steps: [
      [0.5, 0.1],
      [1.2, 0.25],
      [2, 0.4],
    ],
  },
] satisfies readonly Scenario[];

function targetAt(scenario: Scenario, seconds: number) {
  "worklet";
  let target = 0;
  for (const [at, value] of scenario.steps) if (seconds >= at) target = value;
  return target;
}

function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`rounded-full px-3 py-1.5 ${selected ? "bg-accent" : "bg-fill"}`}
    >
      <Text
        className={`text-footnote font-semibold ${selected ? "text-white" : "text-foreground"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Bubbles({ accent, ...pie }: PieProps & { accent: string }) {
  return (
    <View className="items-end gap-1.5 px-4">
      <View className="flex-row gap-1.5">
        <MediaTile {...pie} id="bp" video={false} width={150} />
        <MediaTile {...pie} id="bv" video width={150} />
      </View>
      <FileTile {...pie} accent={accent} outgoing />
    </View>
  );
}

function Stacked({ accent, ...pie }: PieProps & { accent: string }) {
  return (
    <View className="flex-row gap-2.5 px-4">
      <View className="bg-accent size-9 items-center justify-center rounded-full">
        <Text className="text-subhead font-semibold text-white">S</Text>
      </View>
      <View className="flex-1 gap-1.5">
        <Text className="text-subhead text-foreground font-semibold">
          Shawn
        </Text>
        <MediaTile {...pie} id="sp" video={false} width={220} />
        <MediaTile {...pie} id="sv" video width={220} />
        <FileTile {...pie} accent={accent} outgoing={false} />
      </View>
    </View>
  );
}

/** Plays a scenario on the pie, from the start. */
function usePlayback(timing: SharedValue<PieTiming>) {
  // Hidden until a send plays.
  const pie = useSharedValue<PieState>({
    ...startPie(),
    age: 10,
    leavingAt: 0,
  });
  const clock = useSharedValue(-1);
  const scenario = useSharedValue<Scenario | null>(null);
  useFrameCallback(({ timeSincePreviousFrame }) => {
    const playing = scenario.value;
    if (playing === null || clock.value < 0) return;
    const dt = (timeSincePreviousFrame ?? 16) / 1000;
    clock.value += dt;
    const [endAt, ending] = playing.end;
    const target = targetAt(playing, clock.value);
    const ended = clock.value >= endAt ? ending : undefined;
    pie.value = stepPie({ ...pie.value, ended, target }, dt, timing.value);
  });
  return {
    pie,
    play: (next: Scenario) => {
      pie.set(startPie());
      scenario.set(next);
      clock.set(0);
    },
  };
}

/** The corner pie preview: variants, scenarios, bubbles and stacked. */
export function SendProgressPreview() {
  const accentVariable = useCSSVariable("--color-accent");
  const accent =
    typeof accentVariable === "string" ? accentVariable : "#007aff";
  const [variant, setVariant] = useState(0);
  const [scenario, setScenario] = useState<string | null>(null);
  const timing = useSharedValue<PieTiming>(DEFAULT_PIE);
  const { pie, play } = usePlayback(timing);
  const props = { accent, pie, timing };
  return (
    <ScrollView
      className="bg-background flex-1"
      contentContainerClassName="gap-6 py-6"
      contentInsetAdjustmentBehavior="automatic"
    >
      <View className="gap-2 px-4">
        <Text className="text-footnote text-muted font-semibold uppercase">
          Coming and going
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {VARIANTS.map(({ name, timing: chosen }, index) => (
            <Choice
              key={name}
              label={name}
              selected={variant === index}
              onPress={() => {
                setVariant(index);
                timing.set(chosen);
              }}
            />
          ))}
        </View>
        <Text className="text-footnote text-muted mt-2 font-semibold uppercase">
          Play a send
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {SCENARIOS.map((item) => (
            <Choice
              key={item.name}
              label={item.name}
              selected={scenario === item.name}
              onPress={() => {
                setScenario(item.name);
                play(item);
              }}
            />
          ))}
        </View>
      </View>
      <Text className="text-title text-foreground px-4 font-bold">Bubbles</Text>
      <Bubbles {...props} />
      <Text className="text-title text-foreground px-4 font-bold">Stacked</Text>
      <Stacked {...props} />
    </ScrollView>
  );
}
