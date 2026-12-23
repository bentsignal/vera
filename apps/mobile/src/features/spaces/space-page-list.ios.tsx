import type { SharedValue } from "react-native-reanimated";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { Column, FieldGroup, RNHostView } from "@expo/ui";
import { useScrollGeometryChange } from "@expo/ui/swift-ui/modifiers";

import type { SpacePageListProps } from "./space-page-list";
import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import {
  bleedRow,
  bleedSection,
  closeSections,
  topSection,
  underStatusBar,
} from "~/lib/ui-modifiers";
import { SpaceBanner, SpaceHeader } from "./space-header";

/** The native header's height below the status bar. */
const BAR = 54;
/** How far down the system blurs what's under the native header. */
const BLUR = 80;
/** How far the page scrolls, or is pulled, before that shows in full. */
const BLUR_IN = 12;

/**
 * A slight shade behind the status bar. The system picks black or white
 * for the clock by how light the picture is; this tips it to white over
 * ones with dark parts it would get lost in.
 */
const SHADE = "linear-gradient(180deg, rgba(0,0,0,0.28), rgba(0,0,0,0))";

/**
 * The top of the banner again, over the list, while the page is at its
 * top. The system blurs a list under the native header even before it
 * scrolls, and SwiftUI turns that back on whenever it's turned off; this
 * keeps the banner clear at rest, and the blur comes in with the scroll.
 */
function ClearTop({
  offset,
  uri,
  width,
}: {
  offset: SharedValue<number>;
  uri: string;
  width: number;
}) {
  const shown = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(offset.get()), [0, BLUR_IN], [1, 0], "clamp"),
  }));
  // It trails the list by a frame, so it's gone before that could show.
  const moving = useAnimatedStyle(() => ({
    transform: [{ translateY: -offset.get() }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      className="absolute top-0 left-0 overflow-hidden"
      style={[{ height: BLUR, width }, shown]}
    >
      <Animated.View style={moving}>
        <SpaceBanner offset={offset} uri={uri} width={width} />
      </Animated.View>
      <View
        className="absolute inset-0"
        style={{ experimental_backgroundImage: SHADE }}
      />
    </Animated.View>
  );
}

/** iOS `SpacePageList` with a header, which scrolls with the list. */
function WithHeader({ children, onCollapse, space }: SpacePageListProps) {
  const { width } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const banner = space.bannerUrl;
  const [height, setHeight] = useState(Infinity);
  // At rest until the list says: under the native header without a banner.
  const offset = useSharedValue(banner === undefined ? -top - BAR : 0);
  const scroll = useScrollGeometryChange(({ contentOffsetY }) => {
    "worklet";
    offset.set(contentOffsetY);
  });
  useAnimatedReaction(
    () => offset.get() > height - top - BAR,
    (collapsed, before) => {
      if (collapsed !== (before ?? false)) scheduleOnRN(onCollapse, collapsed);
    },
  );
  return (
    <>
      <NativeHost style={{ flex: 1 }}>
        <FieldList
          clearsTabBar
          modifiers={[
            ...closeSections,
            ...(banner === undefined ? [] : underStatusBar),
            ...(scroll === null ? [] : [scroll]),
          ]}
        >
          <FieldGroup.Section modifiers={[...bleedSection, ...topSection]}>
            <Column modifiers={bleedRow}>
              <RNHostView matchContents>
                <View
                  onLayout={({ nativeEvent }) =>
                    setHeight(nativeEvent.layout.height)
                  }
                >
                  <SpaceHeader offset={offset} space={space} width={width} />
                </View>
              </RNHostView>
            </Column>
          </FieldGroup.Section>
          {children}
        </FieldList>
      </NativeHost>
      {banner !== undefined && (
        <ClearTop offset={offset} uri={banner} width={width} />
      )}
    </>
  );
}

export function SpacePageList(props: SpacePageListProps) {
  if (props.header) return <WithHeader {...props} />;
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsTabBar modifiers={closeSections}>
        {props.children}
      </FieldList>
    </NativeHost>
  );
}
