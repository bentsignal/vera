import { Text, View } from "react-native";
import { Image } from "expo-image";
import { withUniwind } from "uniwind";

import { SymbolIcon } from "~/components/symbol-icon";
import { cn } from "~/lib/cn";
import { initials } from "~/lib/initials";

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
 * A person's or group's photo in a circle, over their initials; or a
 * channel's in a squircle like its space's (`SpaceIcon`), over a hashtag.
 */
export function Avatar({
  name,
  size = "md",
  uri,
  channel = false,
}: {
  name: string;
  size?: AvatarSize;
  /** Profile photo; it fades in over the initials once loaded. */
  uri?: string | null;
  channel?: boolean;
}) {
  const { box, px, text } = SIZES[size];
  const shape = shapeOf(px, channel);
  return (
    <View accessibilityLabel={name} className={box} style={shape}>
      <View
        className={cn(
          "absolute items-center justify-center",
          // Under a photo, the monogram stays a point inside its edge, so
          // the gray doesn't show through the photo's smoothed rim as a ring.
          uri ? "inset-px" : "inset-0",
        )}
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
          // Across the circle, not sized to the letter: iOS measures a lone
          // narrow letter ("I" in the header) a hair short and drops it.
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
      {uri ? (
        <StyledImage
          source={{ uri }}
          contentFit="cover"
          // Fades over the initials instead of popping in.
          transition={180}
          className="absolute inset-0"
          style={shape}
        />
      ) : null}
    </View>
  );
}
