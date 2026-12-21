import type { SymbolViewProps } from "expo-symbols";
import { Text as NativeText } from "react-native";
import { Text } from "@expo/ui";

import { ListItem } from "~/components/list-item";
import { SymbolIcon } from "~/components/symbol-icon";
import { RowTrailing } from "./row-trailing";

/**
 * A row in a `FieldGroup.Section` that opens another screen: an accent
 * icon, its label, and a chevron, after its current `value` if it has one.
 */
export function NavigationRow({
  icon,
  label,
  onPress,
  value,
}: {
  icon: SymbolViewProps["name"];
  label: string;
  onPress: () => void;
  value?: string;
}) {
  return (
    <ListItem
      leading={
        <SymbolIcon name={icon} size={20} tintColorClassName="accent-accent" />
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
