import type { Space } from "@decentralized-convex/messages";
import { Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { Column, FieldGroup, RNHostView } from "@expo/ui";

import { SpaceIcon } from "~/components/space-icon";
import { bleedRow, bleedSection } from "~/lib/ui-modifiers";

/** Whether a space draws its own header (it has a photo or a banner). */
export function hasSpaceHeader(space: Space) {
  return space.bannerUrl !== undefined || space.photoUrl !== undefined;
}

/**
 * The top of a space's page when it has pictures: its banner from the
 * very top of the screen down to its photo and name; without a banner,
 * its photo beside its name.
 */
export function SpaceHeader({ space }: { space: Space }) {
  const { width } = useWindowDimensions();
  const banner = space.bannerUrl;
  return (
    <FieldGroup.Section modifiers={bleedSection}>
      <Column modifiers={bleedRow}>
        <RNHostView matchContents>
          <View style={{ width }}>
            {banner !== undefined && (
              <Image
                source={{ uri: banner }}
                contentFit="cover"
                transition={180}
                style={{ height: width / 2, width }}
              />
            )}
            <View
              className={
                banner === undefined
                  ? "flex-row items-center gap-4 px-5 pt-2"
                  : "-mt-10 gap-2 px-5"
              }
            >
              <View
                className={
                  banner === undefined
                    ? ""
                    : "border-background self-start rounded-[24px] border-4"
                }
              >
                <SpaceIcon name={space.name} size="lg" uri={space.photoUrl} />
              </View>
              <Text
                numberOfLines={2}
                className="text-foreground flex-1 text-[30px] font-bold"
              >
                {space.name}
              </Text>
            </View>
          </View>
        </RNHostView>
      </Column>
    </FieldGroup.Section>
  );
}
