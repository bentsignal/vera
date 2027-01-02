import {
  fillMaxWidth,
  onVisibilityChanged,
  weight,
} from "@expo/ui/jetpack-compose/modifiers";

export const fillWidth = [fillMaxWidth()];
export const fillRow = [fillMaxWidth()];
export const growInRow = [weight(1)];
export const prominentButton = [fillMaxWidth()];
export const largeButton = [fillMaxWidth()];
export const circleButton = [];
export const circleProminentButton = [];
export const linkButton = [];
export const destructive = [];
export const dismissKeyboardOnScroll = [];
export const editingList = [];
export const hideKeyboardOnScroll = [];
export const edgeToEdgeRow = [];
export const underStatusBar = [];
export const bleedSection = [];
export const bleedRow = [];
/** A card's margin, for one drawn in a `BleedSection`. */
export const CARD_MARGIN = 0;
export const closeSections = [];
export const firstSection = [];
export const topSection = [];
export const plainRow = [fillMaxWidth()];
/** Calls `handler` when a row scrolls into view (see `ui-modifiers.ts`). */
export function onShown(handler: () => void) {
  return [
    onVisibilityChanged(
      (visible) => {
        if (visible) handler();
      },
      { minFractionVisible: 0 },
    ),
  ];
}
export function choiceButton(_label: string, _selected: boolean) {
  return [];
}

export const nestedListItemColors = { containerColor: "transparent" };
/** A screen's second action; Android draws it as an outlined button. */
export const secondaryButton = [fillMaxWidth()];
