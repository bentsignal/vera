import { useState } from "react";
import { listRowBackground } from "@expo/ui/swift-ui/modifiers";
import { useCSSVariable } from "uniwind";

/** How long a tapped row stays lit: through the push it starts. */
const TAP_HIGHLIGHT_MS = 450;

/**
 * Lights a row as it's tapped, and only then: not as a finger lands, which
 * may start a scroll or a swipe. `color` is the highlight while it's lit,
 * and `modifiers` lights a SwiftUI list row with it. A list lights a row
 * only once a press has been held for a moment, so a quick tap that opens
 * a screen gave no sign it landed.
 */
export function useTapHighlight(onPress: (() => void) | undefined) {
  const highlight = String(useCSSVariable("--color-highlight"));
  const [lit, setLit] = useState(false);
  return {
    color: lit ? highlight : undefined,
    modifiers: lit ? [listRowBackground(highlight)] : [],
    onPress:
      onPress &&
      (() => {
        setLit(true);
        setTimeout(() => setLit(false), TAP_HIGHLIGHT_MS);
        onPress();
      }),
  };
}
