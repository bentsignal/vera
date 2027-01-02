import type { ModifierConfig } from "@expo/ui/swift-ui/modifiers";

/**
 * Platform modifier presets for `@expo/ui` components. The `.ios.ts` and
 * `.android.ts` variants hold the real values; other platforms get none.
 */
export const fillWidth = [] satisfies ModifierConfig[];
/**
 * A settings row that spans its section, so a flexible `Spacer` pushes the
 * value to the trailing edge. Only Compose needs it.
 */
export const fillRow = [] satisfies ModifierConfig[];
/** A field that takes the rest of its `Row`, leaving room for a suffix. */
export const growInRow = [] satisfies ModifierConfig[];
export const prominentButton = [] satisfies ModifierConfig[];
export const largeButton = [] satisfies ModifierConfig[];
export const secondaryButton = [] satisfies ModifierConfig[];
export const circleButton = [] satisfies ModifierConfig[];
export const circleProminentButton = [] satisfies ModifierConfig[];
export const linkButton = [] satisfies ModifierConfig[];
export const destructive = [] satisfies ModifierConfig[];
export const dismissKeyboardOnScroll = [] satisfies ModifierConfig[];
export const editingList = [] satisfies ModifierConfig[];
export const hideKeyboardOnScroll = [] satisfies ModifierConfig[];
export const edgeToEdgeRow = [] satisfies ModifierConfig[];
export const underStatusBar = [] satisfies ModifierConfig[];
export const bleedSection = [] satisfies ModifierConfig[];
export const bleedRow = [] satisfies ModifierConfig[];
/** A card's margin, for one drawn in a `BleedSection`. */
export const CARD_MARGIN = 0;
export const closeSections = [] satisfies ModifierConfig[];
export const firstSection = [] satisfies ModifierConfig[];
export const topSection = [] satisfies ModifierConfig[];
export const plainRow = [] satisfies ModifierConfig[];
export function choiceButton(_label: string, _selected: boolean) {
  return [] satisfies ModifierConfig[];
}
/**
 * Calls `handler` when a row scrolls into view in a `FieldList`, such as
 * one near the end of what's loaded, to load the next page.
 */
export function onShown(_handler: () => void) {
  return [] satisfies ModifierConfig[];
}

/**
 * A `ListItem` inside a `FieldGroup.Section` row. Android draws the section
 * row as a list item already, so the inner one would paint a second
 * background; iOS ignores `colors`.
 */
export const nestedListItemColors = { containerColor: "transparent" };
