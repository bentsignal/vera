import type { Space } from "@decentralized-convex/messages";
import { useRef } from "react";
import { Alert } from "react-native";
import { FieldGroup } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { TextInput } from "~/components/text-input";
import { useAccount } from "~/features/messaging/account";
import { useSpaceUpdates } from "~/features/messaging/space-updates";
import { homeOnHost } from "~/features/spaces/permissions";
import { SpacePicturesSection } from "~/features/spaces/space-pictures-section";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { dismissKeyboardOnScroll } from "~/lib/ui-modifiers";

/** A space's banner, photo, and name (`editSpace`). */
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
        {homeOnHost(address, spaceId) && <SpacePicturesSection space={space} />}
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
      </FieldList>
    </NativeHost>
  );
}
