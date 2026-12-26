import { View } from "react-native";
import { FieldGroup, Text } from "@expo/ui";

import { Avatar } from "~/components/avatar";
import { ListItem } from "~/components/list-item";
import { CameraBadge, UploadingCover } from "~/components/picture-edit";
import { secondaryTextStyle } from "~/lib/colors";

/**
 * The account's photo, name, and address. Tapping it changes the photo,
 * which the camera badge on the photo says. While a new photo uploads, it
 * dims under a spinner, and both fade away when it's done.
 */
export function ProfileSection({
  displayName,
  address,
  avatarUrl,
  uploading,
  onChangePhoto,
}: {
  displayName: string;
  address: string;
  avatarUrl: string | null;
  uploading: boolean;
  onChangePhoto: () => void;
}) {
  return (
    <FieldGroup.Section>
      <ListItem
        leading={
          <View accessibilityHint="Changes your photo" className="size-20">
            <Avatar name={displayName} size="lg" uri={avatarUrl} />
            {uploading && <UploadingCover radius={40} />}
            <CameraBadge className="border-background-elevated right-0 bottom-0" />
          </View>
        }
        supportingText={<Text textStyle={secondaryTextStyle}>{address}</Text>}
        onPress={onChangePhoto}
      >
        <Text textStyle={{ fontSize: 22, fontWeight: "600" }}>
          {displayName}
        </Text>
      </ListItem>
    </FieldGroup.Section>
  );
}
