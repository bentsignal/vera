import type { Space } from "@decentralized-convex/messages";
import { Pressable, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { Column, FieldGroup, RNHostView } from "@expo/ui";

import { CameraBadge, UploadingCover } from "~/components/picture-edit";
import { SpaceIcon } from "~/components/space-icon";
import { useSpaceUpdates } from "~/features/messaging/space-updates";
import {
  BLEED_INSET,
  bleedRow,
  bleedSection,
  CARD_MARGIN,
  firstSection,
} from "~/lib/ui-modifiers";
import { usePictureEditor } from "./picture-editor";

const RADIUS = 26;

/**
 * A space's banner and photo as its page shows them, at the top of its
 * settings; tap either to change it.
 */
export function SpacePicturesSection({ space }: { space: Space }) {
  const { updateSpace } = useSpaceUpdates();
  const { spaceId } = space;
  const window = useWindowDimensions().width;
  const width = window - BLEED_INSET - CARD_MARGIN * 2;
  const photo = usePictureEditor({
    crop: "square",
    noun: "Photo",
    save: (photoUrl) => updateSpace.mutateAsync({ photoUrl, spaceId }),
    url: space.photoUrl,
  });
  const banner = usePictureEditor({
    crop: "wide",
    noun: "Banner",
    save: (bannerUrl) => updateSpace.mutateAsync({ bannerUrl, spaceId }),
    url: space.bannerUrl,
  });
  return (
    <FieldGroup.Section modifiers={[...bleedSection, ...firstSection]}>
      <Column modifiers={bleedRow}>
        <RNHostView matchContents>
          <View
            style={{
              paddingHorizontal: CARD_MARGIN,
              width: width + CARD_MARGIN * 2,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change Banner"
              onPress={banner.edit}
            >
              <View
                className="bg-fill overflow-hidden"
                style={{
                  borderCurve: "continuous",
                  borderRadius: RADIUS,
                  height: width / 2,
                  width,
                }}
              >
                {banner.shown !== null && (
                  <Image
                    source={{ uri: banner.shown }}
                    contentFit="cover"
                    transition={180}
                    style={{ height: "100%", width: "100%" }}
                  />
                )}
              </View>
              {banner.uploading && <UploadingCover radius={RADIUS} />}
              <CameraBadge className="border-background-grouped right-3 bottom-3" />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change Photo"
              className="border-background-grouped -mt-10 ml-4 self-start rounded-[23px] border-3"
              style={{ borderCurve: "continuous" }}
              onPress={photo.edit}
            >
              <SpaceIcon name={space.name} size="lg" uri={photo.shown} />
              {photo.uploading && <UploadingCover radius={20} />}
              <CameraBadge className="border-background-grouped -right-1.5 -bottom-1.5" />
            </Pressable>
          </View>
        </RNHostView>
      </Column>
    </FieldGroup.Section>
  );
}
