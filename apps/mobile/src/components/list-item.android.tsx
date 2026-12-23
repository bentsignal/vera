import { View } from "react-native";
import { ListItem as UIListItem } from "@expo/ui";
import { clickable, clip, Shapes } from "@expo/ui/jetpack-compose/modifiers";

import type { ListItemProps } from "./list-item-types";
import { nestedListItemColors } from "~/lib/ui-modifiers";
import { SymbolIcon } from "./symbol-icon";

/** Rounds the pressed highlight, which Compose would draw square. */
const PRESS_SHAPE = clip(Shapes.RoundedCorner(12));

/**
 * Android `ListItem`. The section already draws each row as a rounded
 * Material list segment, so the row's own container is transparent (with
 * Compose's default it painted a square box inside every segment), and
 * it's clipped before it takes taps so the pressed highlight has rounded
 * corners like the segment around it. An `icon` is centered in the width
 * of a small photo, so labels line up with the rows that show one.
 */
export function ListItem({
  icon,
  iconColor,
  leading,
  onPress,
  modifiers,
  ...props
}: ListItemProps) {
  return (
    <UIListItem
      colors={nestedListItemColors}
      {...props}
      leading={
        icon === undefined ? (
          leading
        ) : (
          <View className="w-7 items-center">
            <SymbolIcon
              name={icon}
              size={20}
              tintColor={iconColor}
              tintColorClassName={
                iconColor === undefined ? "accent-accent" : undefined
              }
            />
          </View>
        )
      }
      modifiers={[
        PRESS_SHAPE,
        ...(onPress ? [clickable(onPress)] : []),
        ...(modifiers ?? []),
      ]}
    />
  );
}
