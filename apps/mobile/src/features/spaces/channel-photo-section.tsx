import { Pressable } from "react-native";
import { Column, FieldGroup, RNHostView } from "@expo/ui";

import type { usePictureEditor } from "./picture-editor";
import { Avatar } from "~/components/avatar";
import { CameraBadge, UploadingCover } from "~/components/picture-edit";
import { firstSection, plainRow } from "~/lib/ui-modifiers";

/** A channel's photo at the top of its settings; tap it to change it. */
export function ChannelPhotoSection({
  name,
  photo,
}: {
  name: string;
  photo: ReturnType<typeof usePictureEditor>;
}) {
  return (
    <FieldGroup.Section modifiers={firstSection}>
      <Column alignment="center" modifiers={plainRow}>
        <RNHostView matchContents>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change Photo"
            onPress={photo.edit}
          >
            <Avatar channel name={name} size="lg" uri={photo.shown} />
            {photo.uploading && <UploadingCover radius={20} />}
            <CameraBadge className="border-background-grouped -right-1.5 -bottom-1.5" />
          </Pressable>
        </RNHostView>
      </Column>
    </FieldGroup.Section>
  );
}
