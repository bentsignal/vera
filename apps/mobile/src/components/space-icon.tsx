import { useState } from "react";
import { Text, View } from "react-native";
import { Image } from "expo-image";
import { withUniwind } from "uniwind";

import { cn } from "~/lib/cn";
import { photoFade } from "~/lib/photo-fade";

const StyledImage = withUniwind(Image);

const SIZES = {
  row: { box: "size-12 rounded-xl", text: "text-title" },
  lg: { box: "size-20 rounded-[20px]", text: "text-[34px]" },
};

/**
 * A space's tile: its photo, or its first letter on the accent color when
 * it has none (or the photo fails). A photo shows nothing until it loads,
 * then fades in the first time (`photoFade`): over the letter or a gray
 * tile, it looked like another icon for a moment each time a space opened.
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
  const [failed, setFailed] = useState<string>();
  const photo = uri && uri !== failed ? uri : null;
  return (
    <View
      accessibilityLabel={name}
      className={cn(
        "items-center justify-center overflow-hidden",
        photo === null && "bg-accent",
        box,
      )}
      style={{ borderCurve: "continuous" }}
    >
      {photo === null ? (
        <Text className={cn("text-on-accent font-bold", text)}>
          {name.charAt(0).toUpperCase()}
        </Text>
      ) : (
        <StyledImage
          source={{ uri: photo }}
          contentFit="cover"
          {...photoFade(photo)}
          className="absolute inset-0"
          onError={() => setFailed(photo)}
        />
      )}
    </View>
  );
}
