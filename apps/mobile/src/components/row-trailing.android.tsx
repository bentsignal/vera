import type { ReactNode } from "react";
import { View } from "react-native";
import { RNHostView } from "@expo/ui";

/**
 * Android `RowTrailing`, hosted at its own size: Compose gives a plain
 * view at a row's end all the width, which squeezed the label into a
 * column of single letters.
 */
export function RowTrailing({ children }: { children: ReactNode }) {
  return (
    <RNHostView matchContents>
      <View className="flex-row items-center gap-2">{children}</View>
    </RNHostView>
  );
}
