import { Pressable, View } from "react-native";

import type { usePictureEditor } from "./picture-editor";
import { Avatar } from "~/components/avatar";
import { BleedSection } from "~/components/bleed-section";
import { CameraBadge, UploadingCover } from "~/components/picture-edit";

/** A channel's photo at the top of its settings; tap it to change it. */
export function ChannelPhotoSection({
  name,
  photo,
}: {
  name: string;
  photo: ReturnType<typeof usePictureEditor>;
}) {
  return (
    <BleedSection>
      <View className="items-center py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change Photo"
          onPress={photo.edit}
        >
          <Avatar channel name={name} size="lg" uri={photo.shown} />
          {photo.uploading && <UploadingCover radius={20} />}
          <CameraBadge className="border-background-grouped -right-1.5 -bottom-1.5" />
        </Pressable>
      </View>
    </BleedSection>
  );
}
