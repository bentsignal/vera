import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import { Column, RNHostView } from "@expo/ui";

/** The list's margins (`field-list.android.tsx`), both sides. */
const MARGINS = 32;

export function useBleedWidth() {
  return useWindowDimensions().width - MARGINS;
}

/**
 * Android `BleedSection`: an item of the list itself, since a section
 * draws every row as a card.
 */
export function BleedSection({
  children,
}: {
  children: ReactNode;
  flush?: boolean;
}) {
  const width = useBleedWidth();
  return (
    <Column>
      <RNHostView matchContents>
        <View style={{ width }}>{children}</View>
      </RNHostView>
    </Column>
  );
}
