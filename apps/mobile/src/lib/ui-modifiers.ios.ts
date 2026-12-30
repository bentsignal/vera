import {
  accessibilityAddTraits,
  accessibilityElement,
  accessibilityLabel,
  buttonBorderShape,
  buttonStyle,
  controlSize,
  environment,
  foregroundStyle,
  frame,
  ignoreSafeArea,
  listRowBackground,
  listRowInsets,
  listRowSeparator,
  listSectionMargins,
  listSectionSpacing,
  onAppear,
  scrollDismissesKeyboard,
} from "@expo/ui/swift-ui/modifiers";

export const fillWidth = [frame({ maxWidth: Infinity })];
export const fillRow = [];
export const growInRow = [];
export const prominentButton = [
  buttonStyle("glassProminent"),
  buttonBorderShape("capsule"),
  controlSize("large"),
];
export const largeButton = [buttonBorderShape("capsule"), controlSize("large")];
/** A screen's second action, beside a `prominentButton`. */
export const secondaryButton = [
  buttonStyle("glass"),
  buttonBorderShape("capsule"),
  controlSize("large"),
];
export const circleButton = [
  buttonStyle("glass"),
  buttonBorderShape("circle"),
  controlSize("large"),
];
export const circleProminentButton = [
  buttonStyle("glassProminent"),
  buttonBorderShape("circle"),
  controlSize("small"),
];
/** Borderless buttons take the accent tint, like iOS text buttons. */
export const linkButton = [buttonStyle("borderless")];
export const destructive = [buttonStyle("borderless"), foregroundStyle("red")];
/** Dragging a form down pulls the keyboard away with it. */
export const dismissKeyboardOnScroll = [
  scrollDismissesKeyboard("interactively"),
];
/** Scrolling a form at all puts the keyboard away. */
export const hideKeyboardOnScroll = [scrollDismissesKeyboard("immediately")];
/** A form in editing mode: rows that can be deleted show their control. */
export const editingList = [environment({ key: "editMode", value: "active" })];
/** A form row whose content (such as a carousel) reaches the card edges. */
export const edgeToEdgeRow = [
  listRowInsets({ bottom: 10, leading: 0, top: 12, trailing: 0 }),
];
/** A list that runs up under the status bar, for a banner at its top. */
export const underStatusBar = [ignoreSafeArea({ edges: "top" })];
/** A section whose one row reaches the screen's edges, without a card. */
export const bleedSection = [
  listSectionMargins({ edges: "horizontal", length: 0 }),
];
/** That row: no insets and no card behind it. */
export const bleedRow = [
  listRowInsets({ bottom: 0, leading: 0, top: 0, trailing: 0 }),
  listRowBackground("clear"),
  listRowSeparator("hidden"),
];
/** A card's margin, for one drawn in a `BleedSection`. */
export const CARD_MARGIN = 16;
/** Sections closer together than a form's usual, for a page of rows. */
export const closeSections = [listSectionSpacing(20)];
/** The first section, right under the search bar or header. */
export const firstSection = [listSectionMargins({ edges: "top", length: 8 })];
/**
 * A first section that starts at the very top of the list, without the
 * margin a form puts there (it showed as a bar above a space's banner).
 */
export const topSection = [listSectionMargins({ edges: "top", length: 0 })];
/** A full-width form row drawn straight on the page, without a card. */
export const plainRow = [
  frame({ maxWidth: Infinity }),
  listRowBackground("clear"),
];
/** Calls `handler` when a row scrolls into view (see `ui-modifiers.ts`). */
export function onShown(handler: () => void) {
  return [onAppear(handler)];
}

/** One choice in a row of custom-drawn options, read as a labeled button. */
export function choiceButton(label: string, selected: boolean) {
  return [
    accessibilityElement("ignore"),
    accessibilityLabel(label),
    accessibilityAddTraits(
      selected ? ["isButton", "isSelected"] : ["isButton"],
    ),
  ];
}

export const nestedListItemColors = { containerColor: "transparent" };
