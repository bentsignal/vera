import { useState } from "react";
import { Text, View } from "react-native";
import { Image } from "expo-image";
import { withUniwind } from "uniwind";

import { SymbolIcon } from "~/components/symbol-icon";
import { cn } from "~/lib/cn";
import { initials } from "~/lib/initials";
import { photoFade } from "~/lib/photo-fade";

const StyledImage = withUniwind(Image);

// iMessage's monogram: white initials on a soft gray gradient.
const MONOGRAM_GRADIENT = "linear-gradient(180deg, #a6abb8, #858994)";

const CHANNEL_SYMBOL = { android: "tag", ios: "number" } as const;

const SIZES = {
  xs: { box: "size-[18px]", px: 18, text: "text-[8px]" },
  sm: { box: "size-7", px: 28, text: "text-caption" },
  row: { box: "size-9", px: 36, text: "text-footnote" },
  list: { box: "size-[46px]", px: 46, text: "text-[19px]" },
  md: { box: "size-12", px: 48, text: "text-headline" },
  header: { box: "size-[52px]", px: 52, text: "text-[21px]" },
  lg: { box: "size-20", px: 80, text: "text-title" },
  xl: { box: "size-[104px]", px: 104, text: "text-[42px]" },
};

export type AvatarSize = keyof typeof SIZES;

/** A circle for people and groups; a channel's squircle, as its space's. */
function shapeOf(px: number, channel: boolean) {
  return channel
    ? ({ borderCurve: "continuous", borderRadius: px / 4 } as const)
    : { borderRadius: px / 2 };
}

/**
 * A person's or group's photo in a circle, or their initials when they
 * have none; a channel's in a squircle like its space's (`SpaceIcon`),
 * or a hashtag. A photo shows nothing until it loads, so the initials
 * never flash first, then fades in the first time (`photoFade`).
 */
export function Avatar({
  name,
  size = "md",
  uri,
  channel = false,
}: {
  name: string;
  size?: AvatarSize;
  /** Profile photo; without one (or if it fails), the initials. */
  uri?: string | null;
  channel?: boolean;
}) {
  const { box, px, text } = SIZES[size];
  const shape = shapeOf(px, channel);
  const [failed, setFailed] = useState<string>();
  const photo = uri && uri !== failed ? uri : null;
  return (
    <View accessibilityLabel={name} className={box} style={shape}>
      {photo === null ? (
        <View
          className="absolute inset-0 items-center justify-center"
          style={[shape, { experimental_backgroundImage: MONOGRAM_GRADIENT }]}
        >
          {channel ? (
            <SymbolIcon
              name={CHANNEL_SYMBOL}
              size={Math.round(px * 0.44)}
              weight="semibold"
              tintColor="#ffffff"
            />
          ) : (
            // Across the circle, not sized to the letter: iOS measures a
            // lone narrow letter ("I" in the header) a hair short and
            // drops it.
            <Text
              className={cn(
                "self-stretch text-center font-semibold text-white",
                text,
              )}
            >
              {initials(name)}
            </Text>
          )}
        </View>
      ) : (
        <StyledImage
          source={{ uri: photo }}
          // A list reusing this row for someone else shows nothing until
          // their photo loads, never the last person's.
          recyclingKey={photo}
          contentFit="cover"
          {...photoFade(photo)}
          className="absolute inset-0"
          style={shape}
          onError={() => setFailed(photo)}
        />
      )}
    </View>
  );
}
