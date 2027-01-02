import type { Space } from "@decentralized-convex/messages";
import type { SharedValue } from "react-native-reanimated";
import { Text, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { Image } from "expo-image";

import { SpaceIcon } from "~/components/space-icon";
import { cn } from "~/lib/cn";
import { photoFade } from "~/lib/photo-fade";

/**
 * A space's banner. Pulled down past the top of the page, it stretches to
 * stay against the top of the screen.
 */
export function SpaceBanner({
  offset,
  uri,
  width,
}: {
  offset?: SharedValue<number>;
  uri: string;
  width: number;
}) {
  const height = width / 2;
  const stretch = useAnimatedStyle(() => {
    // A little more than the pull, which this trails by a frame.
    const pull = 1.3 * Math.max(0, -(offset?.get() ?? 0));
    return {
      transform: [{ translateY: -pull / 2 }, { scale: 1 + pull / height }],
    };
  });
  return (
    <Animated.View
      // A card inside Android's margins; iOS's reaches the screen's edges.
      className="android:rounded-[20px] overflow-hidden"
      style={[{ height, width }, stretch]}
    >
      <Image
        source={{ uri }}
        contentFit="cover"
        {...photoFade(uri)}
        style={{ height, width }}
      />
    </Animated.View>
  );
}

/**
 * The top of a space's page when it has pictures: its banner from the
 * top of the page down to its photo and name; without a banner, its photo
 * beside its name.
 */
export function SpaceHeader({
  offset,
  space,
  width,
}: {
  /** How far the page has scrolled, where the banner stretches. */
  offset?: SharedValue<number>;
  space: Space;
  width: number;
}) {
  const banner = space.bannerUrl;
  const bare = banner === undefined;
  return (
    <View style={{ width }}>
      {!bare && <SpaceBanner offset={offset} uri={banner} width={width} />}
      <View
        className={cn(
          "px-5",
          bare ? "flex-row items-center gap-4 pt-2" : "-mt-10 gap-2",
        )}
      >
        <View
          // Cut out of the banner in the page's own color.
          className={
            bare
              ? undefined
              : "border-background-grouped self-start rounded-[23px] border-3"
          }
          style={{ borderCurve: "continuous" }}
        >
          <SpaceIcon name={space.name} size="lg" uri={space.photoUrl} />
        </View>
        <Text
          numberOfLines={2}
          className={cn(
            "text-foreground text-[30px] font-bold",
            bare && "flex-1",
          )}
        >
          {space.name}
        </Text>
      </View>
    </View>
  );
}
