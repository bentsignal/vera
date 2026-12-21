import { Text, View } from "react-native";
import { Image } from "expo-image";
import { withUniwind } from "uniwind";

import { cn } from "~/lib/cn";

const StyledImage = withUniwind(Image);

const SIZES = {
  row: { box: "size-12 rounded-xl", text: "text-title" },
  lg: { box: "size-20 rounded-[20px]", text: "text-[34px]" },
};

/**
 * A space's tile: its photo, or its first letter on the accent color.
 */
export function SpaceIcon({
  name,
  size = "row",
  uri,
}: {
  name: string;
  size?: keyof typeof SIZES;
  uri?: string | null;
}) {
  const { box, text } = SIZES[size];
  return (
    <View
      accessibilityLabel={name}
      className={cn(
        "bg-accent items-center justify-center overflow-hidden",
        box,
      )}
      style={{ borderCurve: "continuous" }}
    >
      <Text className={cn("text-on-accent font-bold", text)}>
        {name.charAt(0).toUpperCase()}
      </Text>
      {uri ? (
        <StyledImage
          source={{ uri }}
          contentFit="cover"
          transition={180}
          className="absolute inset-0"
        />
      ) : null}
    </View>
  );
}
