import type { SymbolViewProps } from "expo-symbols";
import { Text as NativeText, View } from "react-native";
import { Text } from "@expo/ui";

import { ListItem } from "~/components/list-item";
import { SymbolIcon } from "~/components/symbol-icon";
import { RowTrailing } from "./row-trailing";

/**
 * A row in a `FieldGroup.Section` that opens another screen: an accent
 * icon, its label, and a chevron, after its current `value` if it has one.
 */
export function NavigationRow({
  besideTiles = false,
  color,
  icon,
  label,
  onPress,
  value,
}: {
  /**
   * Centers the icon in the width of a channel's photo, so labels line up
   * with the channel rows on the same page.
   */
  besideTiles?: boolean;
  /** The icon's color, when it isn't the accent. */
  color?: string;
  icon: SymbolViewProps["name"];
  label: string;
  onPress: () => void;
  value?: string;
}) {
  return (
    <ListItem
      leading={
        <View className={besideTiles ? "w-7 items-center" : "w-5 items-center"}>
          <SymbolIcon
            name={icon}
            size={20}
            tintColor={color}
            tintColorClassName={
              color === undefined ? "accent-accent" : undefined
            }
          />
        </View>
      }
      trailing={
        <RowTrailing>
          {value !== undefined && (
            <NativeText className="text-body text-muted">{value}</NativeText>
          )}
          <SymbolIcon
            name={{ android: "chevron_right", ios: "chevron.right" }}
            size={14}
            weight="semibold"
            tintColorClassName="accent-subtle"
          />
        </RowTrailing>
      }
      onPress={onPress}
    >
      <Text>{label}</Text>
    </ListItem>
  );
}
