import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import { Column, FieldGroup, RNHostView } from "@expo/ui";

import {
  bleedRow,
  bleedSection,
  firstSection,
  topSection,
} from "~/lib/ui-modifiers";

/** How wide a `BleedSection`'s content is. */
export function useBleedWidth() {
  return useWindowDimensions().width;
}

/**
 * The first thing in a `FieldList`, drawn straight on the page as wide as
 * the screen, without a card; with `flush`, from the very top of the list.
 * Android's stays inside the list's margins (`bleed-section.android.tsx`).
 */
export function BleedSection({
  children,
  flush = false,
}: {
  children: ReactNode;
  flush?: boolean;
}) {
  const width = useBleedWidth();
  return (
    <FieldGroup.Section
      modifiers={[...bleedSection, ...(flush ? topSection : firstSection)]}
    >
      <Column modifiers={bleedRow}>
        <RNHostView matchContents>
          <View style={{ width }}>{children}</View>
        </RNHostView>
      </Column>
    </FieldGroup.Section>
  );
}
