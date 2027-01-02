import type { ListItemProps as UIListItemProps } from "@expo/ui";
import type { SymbolViewProps } from "expo-symbols";
import type { ColorValue } from "react-native";

/** A symbol's name on each platform. */
export type PlatformSymbol = Required<
  Pick<Exclude<SymbolViewProps["name"], string>, "android" | "ios">
>;

export interface ListItemProps extends UIListItemProps {
  /**
   * A symbol before the label, in place of `leading`: each platform's own
   * size and spacing, so labels line up from row to row and with rows
   * that show a photo.
   */
  icon?: PlatformSymbol;
  /** The icon's color, when it isn't the accent. */
  iconColor?: ColorValue;
}
