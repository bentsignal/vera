import { useRef, useState } from "react";
import { Alert } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { FieldGroup, Switch } from "@expo/ui";

import { NativeHost } from "~/components/native-host";
import { TextInput } from "~/components/text-input";
import { sheetIcons } from "~/features/compose/sheet";
import { AccountScope, useAccount } from "~/features/messaging/account";
import { newId } from "~/features/messaging/optimistic";
import { useSpace, useSpaceActions } from "~/features/messaging/spaces";
import { alertInboxFull, inboxFull } from "~/features/spaces/join-settings";

/**
 * Names a new channel and what new members start with: out of their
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
  // The sheet closes as it creates; a second tap must not make another.
  const created = useRef(false);

  function create() {
    if (created.current) return;
    created.current = true;
    void createChannel
      .mutateAsync({
        conversationId: newId("channel", self),
        joinMuted: muted,
        joinShowsInInbox: showsInInbox,
        name: name.trim(),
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
        <FieldGroup>
          <FieldGroup.Section title="Channel Name">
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
        </FieldGroup>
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
