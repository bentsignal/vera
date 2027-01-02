import type { ReactNode } from "react";
import { View } from "react-native";

/**
 * What a `ListItem` shows at its end, side by side: icons, a value, a
 * badge. Plain React Native views, which the row sizes to their content
 * and puts flush with its edge; a native `Row` there was measured too
 * wide and sat well in from the edge (#237).
 */
export function RowTrailing({ children }: { children: ReactNode }) {
  return <View className="flex-row items-center gap-2">{children}</View>;
}
