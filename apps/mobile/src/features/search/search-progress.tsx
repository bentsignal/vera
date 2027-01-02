import { ActivityIndicator } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { usePending } from "~/components/pending";

/** Keep the list interactive and in place, even during the spinner's minimum time. */
export function SearchProgress({ searching }: { searching: boolean }) {
  const phase = usePending(searching, false, 500);
  if (phase === "ready" || phase === "blank") return null;
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      pointerEvents="none"
      className="bg-background absolute top-1/3 size-10 items-center justify-center self-center rounded-full"
    >
      <ActivityIndicator accessibilityLabel="Searching" />
    </Animated.View>
  );
}
