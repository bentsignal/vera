import type { ReactNode } from "react";
import {
  Button,
  HStack,
  Image,
  Label,
  RNHostView,
  Spacer,
  Text,
  VStack,
} from "@expo/ui/swift-ui";
import {
  buttonStyle,
  contentShape,
  font,
  foregroundStyle,
  offset,
  shapes,
} from "@expo/ui/swift-ui/modifiers";
import { useCSSVariable } from "uniwind";

import type { ListItemProps } from "./list-item-types";
import { useTapHighlight } from "./tap-highlight";

/**
 * A row in a `FieldGroup.Section`, spaced as iOS spaces its own. An `icon`
 * is a native `Label`: the list centers every symbol in one column at the
 * size of the text, and starts the labels after it. A `leading` photo is
 * centered between the card's edge and the label too, and a small one's
 * label lines up with the icons'. Expo UI's `ListItem` has neither (it
 * leaves more room before a photo than after). `list-item.android.tsx` is
 * the Compose row.
 */
export function ListItem({
  children,
  icon,
  iconColor,
  leading,
  modifiers = [],
  onPress,
  supportingText,
  testID,
  trailing,
}: ListItemProps) {
  const accent = useCSSVariable("--color-accent");
  const foreground = useCSSVariable("--color-foreground");
  const tapped = useTapHighlight(onPress);
  return (
    <Button
      onPress={tapped.onPress}
      // A form's own style, so a held press lights the row as in Settings.
      // "plain" (Expo UI's) gives no sign of the press.
      modifiers={[buttonStyle("automatic"), ...tapped.modifiers, ...modifiers]}
      testID={testID}
    >
      <HStack
        spacing={12}
        modifiers={[
          contentShape(shapes.rectangle()),
          // Labels in the text's color, not the button's accent.
          foregroundStyle(String(foreground)),
        ]}
      >
        {isShown(leading) && (
          <HStack modifiers={[offset({ x: LEADING_OFFSET })]}>
            <Hosted>{leading}</Hosted>
          </HStack>
        )}
        {icon === undefined ? (
          <RowText supportingText={supportingText}>{children}</RowText>
        ) : (
          <Label
            icon={
              <Image
                systemName={icon.ios}
                color={iconColor ?? String(accent)}
                modifiers={[font({ textStyle: "body" })]}
              />
            }
          >
            <RowText supportingText={supportingText}>{children}</RowText>
          </Label>
        )}
        <Spacer />
        {isShown(trailing) && <Hosted>{trailing}</Hosted>}
      </HStack>
    </Button>
  );
}

/**
 * The card insets a row by 16 and the label starts 12 after its photo;
 * iOS centers it between the two.
 */
export const LEADING_OFFSET = -2;

function isShown(node: ReactNode) {
  return node !== undefined && node !== null && typeof node !== "boolean";
}

/** A row's label over its `supportingText`. */
function RowText({
  children,
  supportingText,
}: Pick<ListItemProps, "children" | "supportingText">) {
  return (
    <VStack alignment="leading" spacing={2}>
      {/* SwiftUI can't draw a bare string. */}
      {typeof children === "string" ? <Text>{children}</Text> : <>{children}</>}
      {supportingText}
    </VStack>
  );
}

/** React Native views in the row, at the size they measure. */
function Hosted({ children }: { children: ReactNode }) {
  return (
    <RNHostView matchContents>
      <>{children}</>
    </RNHostView>
  );
}
