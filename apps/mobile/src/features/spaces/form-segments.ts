import { useColorScheme } from "react-native";
import { useMaterialColors } from "@expo/ui/jetpack-compose";
import { useCSSVariable } from "uniwind";

// React Native rows drawn like an Android form's (Android only): Compose's
// lists can't be reordered, and a form section draws all its rows at once.

/** Between sections, as in `FieldList`. */
export const SECTION_GAP = 24;
/** Between rows, as in `FieldGroup.Section`. */
export const ROW_GAP = 2;

/** Whether a row is at its card's top and bottom, where it's rounder. */
export function endsOf(index: number, count: number) {
  return { bottom: index === count - 1, top: index === 0 };
}

/** A row's corners: round at its card's ends, nearly square between. */
export function segmentCorners(ends: ReturnType<typeof endsOf>) {
  const top = ends.top ? 20 : 4;
  const bottom = ends.bottom ? 20 : 4;
  return {
    borderBottomLeftRadius: bottom,
    borderBottomRightRadius: bottom,
    borderTopLeftRadius: top,
    borderTopRightRadius: top,
  };
}

/**
 * The Material colors Android's forms use, from the accent seed and
 * scheme `NativeHost` uses.
 */
export function useFormColors() {
  const accent = useCSSVariable("--color-accent");
  const scheme = useColorScheme();
  return useMaterialColors({
    colorScheme: scheme === "dark" ? "dark" : "light",
    seedColor: typeof accent === "string" ? accent : undefined,
  });
}
