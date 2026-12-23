import type { ReactNode } from "react";
import { Text as NativeText } from "react-native";
import {
  HStack,
  Menu,
  RNHostView,
  Section,
  Spacer,
  Text,
  Toggle,
} from "@expo/ui/swift-ui";
import {
  buttonStyle,
  contentShape,
  foregroundStyle,
  menuOrder,
  menuStyle,
  offset,
  shapes,
} from "@expo/ui/swift-ui/modifiers";

import { LEADING_OFFSET } from "~/components/list-item";
import { RowTrailing } from "~/components/row-trailing";
import { SymbolIcon } from "~/components/symbol-icon";

/** One choice in a `MenuRow`'s menu, checked while it's `on`. */
export interface MenuOption {
  key: string;
  label: string;
  on: boolean;
  onPress: () => void;
}

export interface MenuRowProps {
  label: string;
  leading?: ReactNode;
  /** The menu's options, in groups with a line between them. */
  options: readonly (readonly MenuOption[])[];
  /** Icons before the value. */
  marks?: ReactNode;
  value: string;
}

/**
 * A row whose whole width opens a menu of settings, with the main one's
 * value at its end. `menu-row.android.tsx` drops a Material menu.
 */
export function MenuRow({
  label,
  leading,
  marks,
  options,
  value,
}: MenuRowProps) {
  return (
    <Menu
      label={
        <HStack spacing={12} modifiers={[contentShape(shapes.rectangle())]}>
          {leading !== undefined && (
            <HStack modifiers={[offset({ x: LEADING_OFFSET })]}>
              <RNHostView matchContents>{<>{leading}</>}</RNHostView>
            </HStack>
          )}
          <Text
            modifiers={[
              foregroundStyle({ style: "primary", type: "hierarchical" }),
            ]}
          >
            {label}
          </Text>
          <Spacer />
          <RNHostView matchContents>
            <RowTrailing>
              {marks}
              <NativeText className="text-body text-muted">{value}</NativeText>
              <SymbolIcon
                name={{
                  android: "unfold_more",
                  ios: "chevron.up.chevron.down",
                }}
                size={14}
                weight="semibold"
                tintColorClassName="accent-subtle"
              />
            </RowTrailing>
          </RNHostView>
        </HStack>
      }
      modifiers={[
        menuStyle("button"),
        buttonStyle("plain"),
        menuOrder("fixed"),
      ]}
    >
      {options.map((group) => (
        <Section key={group[0]?.key}>
          {group.map((option) => (
            <Toggle
              key={option.key}
              isOn={option.on}
              label={option.label}
              onIsOnChange={option.onPress}
            />
          ))}
        </Section>
      ))}
    </Menu>
  );
}
