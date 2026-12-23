import { useRef, useState } from "react";
import { Alert } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { FieldGroup, Switch } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { TextInput } from "~/components/text-input";
import { sheetIcons } from "~/features/compose/sheet";
import { AccountScope, useAccount } from "~/features/messaging/account";
import { newId } from "~/features/messaging/optimistic";
import { useSpaceUpdates } from "~/features/messaging/space-updates";
import { useSpace, useSpaceActions } from "~/features/messaging/spaces";
import { ChannelPhotoSection } from "~/features/spaces/channel-photo-section";
import { alertInboxFull, inboxFull } from "~/features/spaces/join-settings";
import { homeOnHost } from "~/features/spaces/permissions";
import { usePictureEditor } from "~/features/spaces/picture-editor";

/**
 * Names a new channel, its photo, and what new members start with: out of their
 * Inbox and muted unless turned on here. The sheet closes as it saves,
 * and the channel shows right away.
 */
function NewChannel({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const { address: self } = useAccount();
  const { space } = useSpace(spaceId);
  const { createChannel } = useSpaceActions();
  const [name, setName] = useState("");
  const [showsInInbox, setShowsInInbox] = useState(false);
  const [muted, setMuted] = useState(true);
  const [photoUrl, setPhotoUrl] = useState<string>();
  // Set once it's created: the sheet closes as it creates, so a second
  // tap must not make another, and a photo still uploading is added to it.
  const created = useRef<string>(undefined);
  const { updateChannel } = useSpaceUpdates();
  const photo = usePictureEditor({
    crop: "square",
    noun: "Photo",
    save: (url) => {
      if (created.current !== undefined) {
        return updateChannel.mutateAsync({
          conversationId: created.current,
          photoUrl: url,
        });
      }
      setPhotoUrl(url ?? undefined);
      return Promise.resolve();
    },
    url: photoUrl,
  });

  function create() {
    if (created.current !== undefined) return;
    const conversationId = newId("channel", self);
    created.current = conversationId;
    void createChannel
      .mutateAsync({
        conversationId,
        joinMuted: muted,
        joinShowsInInbox: showsInInbox,
        name: name.trim(),
        photoUrl,
        spaceId,
      })
      .catch(() =>
        Alert.alert("Couldn't Create Channel", "Try again in a moment."),
      );
    router.dismiss();
  }

  return (
    <>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={sheetIcons.done}
          accessibilityLabel="Create Channel"
          variant="prominent"
          disabled={name.trim().length === 0}
          onPress={create}
        />
      </Stack.Toolbar>
      <NativeHost style={{ flex: 1 }}>
        <FieldList clearsNavigationBar>
          {homeOnHost(self, spaceId) && (
            <ChannelPhotoSection name={name} photo={photo} />
          )}
          <FieldGroup.Section title="Name">
            <TextInput
              autoFocus
              autoCapitalize="none"
              placeholder="new-channel"
              onChangeText={setName}
            />
          </FieldGroup.Section>
          <FieldGroup.Section title="For New Members">
            <Switch
              label="Show in Inbox"
              value={showsInInbox}
              onValueChange={(on) => {
                if (on && space !== undefined && inboxFull(space)) {
                  alertInboxFull();
                  return;
                }
                setShowsInInbox(on);
              }}
            />
            <Switch
              label="Start Muted"
              value={muted}
              onValueChange={setMuted}
            />
          </FieldGroup.Section>
        </FieldList>
      </NativeHost>
    </>
  );
}

export default function NewChannelScreen() {
  const { account, spaceId } = useLocalSearchParams<{
    account?: string;
    spaceId: string;
  }>();
  return (
    <AccountScope address={account}>
      <NewChannel spaceId={spaceId} />
    </AccountScope>
  );
}
