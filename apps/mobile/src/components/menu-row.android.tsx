import { useState } from "react";
import { Text as NativeText } from "react-native";
import {
  DropdownMenu,
  DropdownMenuItem,
  HorizontalDivider,
  Text,
} from "@expo/ui/jetpack-compose";

import type { MenuRowProps } from "./menu-row";
import { ListItem } from "~/components/list-item";
import { RowTrailing } from "~/components/row-trailing";
import { SymbolIcon } from "~/components/symbol-icon";

export type { MenuOption } from "./menu-row";

/** Android `MenuRow`: a row that drops a Material menu of its settings. */
export function MenuRow({
  label,
  leading,
  marks,
  options,
  value,
}: MenuRowProps) {
  const [expanded, setExpanded] = useState(false);
  return (
    <DropdownMenu
      expanded={expanded}
      onDismissRequest={() => setExpanded(false)}
    >
      <DropdownMenu.Trigger>
        <ListItem
          leading={leading}
          trailing={
            <RowTrailing>
              {marks}
              <NativeText className="text-body text-muted">{value}</NativeText>
            </RowTrailing>
          }
          onPress={() => setExpanded(true)}
        >
          {label}
        </ListItem>
      </DropdownMenu.Trigger>
      <DropdownMenu.Items>
        {options.flatMap((group, index) => [
          ...(index === 0
            ? []
            : [<HorizontalDivider key={`line-${group[0]?.key}`} />]),
          ...group.map((option) => (
            <DropdownMenuItem
              key={option.key}
              onClick={() => {
                setExpanded(false);
                option.onPress();
              }}
            >
              <DropdownMenuItem.Text>
                <Text>{option.label}</Text>
              </DropdownMenuItem.Text>
              {option.on && (
                <DropdownMenuItem.TrailingIcon>
                  <SymbolIcon
                    name={{ android: "check", ios: "checkmark" }}
                    size={18}
                    tintColorClassName="accent-accent"
                  />
                </DropdownMenuItem.TrailingIcon>
              )}
            </DropdownMenuItem>
          )),
        ])}
      </DropdownMenu.Items>
    </DropdownMenu>
  );
}
