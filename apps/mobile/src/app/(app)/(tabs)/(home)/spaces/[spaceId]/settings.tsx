import type { Space } from "@decentralized-convex/messages";
import { useRef } from "react";
import { Alert, View } from "react-native";
import { Image } from "expo-image";
import { FieldGroup } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { ListItem } from "~/components/list-item";
import { NativeHost } from "~/components/native-host";
import { SpaceIcon } from "~/components/space-icon";
import { TextInput } from "~/components/text-input";
import { useAccount } from "~/features/messaging/account";
import { useSpaceUpdates } from "~/features/messaging/space-updates";
import { homeOnHost } from "~/features/spaces/permissions";
import { usePictureEditor } from "~/features/spaces/picture-editor";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { dismissKeyboardOnScroll } from "~/lib/ui-modifiers";

/** A space's name, photo, and banner (`editSpace`). */
export default function SpaceSettingsScreen() {
  return (
    <SpaceSubpage title="Space Settings">
      {(space) => <SpaceSettings space={space} />}
    </SpaceSubpage>
  );
}

function SpaceSettings({ space }: { space: Space }) {
  const { address } = useAccount();
  const { updateSpace } = useSpaceUpdates();
  const { spaceId } = space;
  const typed = useRef<string>(undefined);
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

  function rename() {
    const name = typed.current?.trim() ?? "";
    if (name.length === 0 || name === space.name) return;
    void updateSpace
      .mutateAsync({ name, spaceId })
      .catch(() =>
        Alert.alert("Couldn't Rename Space", "Try again in a moment."),
      );
  }

  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsTabBar modifiers={dismissKeyboardOnScroll}>
        <FieldGroup.Section title="Name">
          <TextInput
            defaultValue={space.name}
            placeholder="Space Name"
            onChangeText={(text) => {
              typed.current = text;
            }}
            onBlur={rename}
            onSubmitEditing={rename}
          />
        </FieldGroup.Section>
        {homeOnHost(address, spaceId) && (
          <FieldGroup.Section>
            <ListItem
              leading={<SpaceIcon name={space.name} uri={photo.shown} />}
              onPress={photo.edit}
            >
              Photo
            </ListItem>
            <ListItem
              leading={
                <View
                  className="bg-fill h-12 w-24 overflow-hidden rounded-lg"
                  style={{ borderCurve: "continuous" }}
                >
                  {banner.shown !== null && (
                    <Image
                      source={{ uri: banner.shown }}
                      contentFit="cover"
                      style={{ height: "100%", width: "100%" }}
                    />
                  )}
                </View>
              }
              onPress={banner.edit}
            >
              Banner
            </ListItem>
          </FieldGroup.Section>
        )}
      </FieldList>
    </NativeHost>
  );
}
