import { useState } from "react";
import { listRowBackground } from "@expo/ui/swift-ui/modifiers";
import { useCSSVariable } from "uniwind";

/** How long a tapped row stays lit: through the push it starts. */
const TAP_HIGHLIGHT_MS = 450;

/**
 * Lights a SwiftUI list row as it's tapped, in `modifiers` for the row.
 * A list lights a row only once a press has been held for a moment (it
 * might be a scroll), so a quick tap that opens a screen gave no sign it
 * landed.
 */
export function useTapHighlight(onPress: (() => void) | undefined) {
  const highlight = useCSSVariable("--color-highlight");
  const [lit, setLit] = useState(false);
  return {
    modifiers: lit ? [listRowBackground(String(highlight))] : [],
    onPress:
      onPress &&
      (() => {
        setLit(true);
        setTimeout(() => setLit(false), TAP_HIGHLIGHT_MS);
        onPress();
      }),
  };
}
