import type { Space } from "@decentralized-convex/messages";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";

import { BleedSection, useBleedWidth } from "~/components/bleed-section";
import { CameraBadge, UploadingCover } from "~/components/picture-edit";
import { SpaceIcon } from "~/components/space-icon";
import { useSpaceUpdates } from "~/features/messaging/space-updates";
import { photoFade } from "~/lib/photo-fade";
import { CARD_MARGIN } from "~/lib/ui-modifiers";
import { usePictureEditor } from "./picture-editor";

const RADIUS = 26;

/**
 * A space's banner and photo as its page shows them, at the top of its
 * settings; tap either to change it.
 */
export function SpacePicturesSection({ space }: { space: Space }) {
  const { updateSpace } = useSpaceUpdates();
  const { spaceId } = space;
  const width = useBleedWidth() - CARD_MARGIN * 2;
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
    <BleedSection>
      <View className="pb-2" style={{ paddingHorizontal: CARD_MARGIN }}>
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
                {...photoFade(banner.shown)}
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
    </BleedSection>
  );
}
