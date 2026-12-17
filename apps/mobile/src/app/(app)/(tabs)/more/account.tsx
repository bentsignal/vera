import { useState } from "react";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { FieldGroup } from "@expo/ui";

import { showActionSheet } from "~/components/action-sheet";
import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { NavigationRow } from "~/components/navigation-row";
import { TextInput } from "~/components/text-input";
import { DeveloperSection } from "~/features/dev/developer-section";
import {
  AccountScope,
  useAccount,
  useAccounts,
} from "~/features/messaging/account";
import { AccountSection } from "~/features/settings/account-section";
import { ProfileSection } from "~/features/settings/profile-section";
import { useProfileEditor } from "~/features/settings/use-profile-editor";
import { dismissKeyboardOnScroll } from "~/lib/ui-modifiers";

function AccountSettings() {
  const router = useRouter();
  const { address } = useAccount();
  const profile = useProfileEditor();
  const photoActions = [
    { label: "Take Photo", onPress: () => void profile.changePhoto("camera") },
    {
      label: "Choose from Library",
      onPress: () => void profile.changePhoto("library"),
    },
    ...(profile.avatarUrl === null
      ? []
      : [
          {
            destructive: true,
            label: "Remove Photo",
            onPress: () => void profile.removePhoto(),
          },
        ]),
  ];

  return (
    <>
      <NativeHost style={{ flex: 1 }}>
        <FieldList modifiers={dismissKeyboardOnScroll}>
          <ProfileSection
            displayName={profile.displayName}
            address={address}
            avatarUrl={profile.avatarUrl}
            uploading={profile.uploading}
            onChangePhoto={() => showActionSheet(photoActions)}
          />
          <FieldGroup.Section title="Display Name">
            <TextInput
              key={String(profile.isLoaded)}
              defaultValue={profile.savedName}
              placeholder="Your name"
              autoComplete="name"
              onChangeText={profile.changeName}
            />
          </FieldGroup.Section>
          <FieldGroup.Section>
            <NavigationRow
              icon={{ android: "add_reaction", ios: "face.smiling.inverse" }}
              label="Emojis"
              onPress={() =>
                router.push({
                  params: { account: address },
                  pathname: "/custom-emoji",
                })
              }
            />
          </FieldGroup.Section>
          <DeveloperSection />
          <AccountSection />
        </FieldList>
      </NativeHost>
    </>
  );
}

/** One signed-in account's profile, tools, and sign-out. */
export default function AccountSettingsScreen() {
  const { account, title } = useLocalSearchParams<{
    account: string;
    title?: string;
  }>();
  const accounts = useAccounts();
  // Signing out drops the account before this screen closes; it keeps
  // showing the account it opened with until it's gone.
  const [opened] = useState(() =>
    accounts.find((session) => session.address === account),
  );
  return (
    <AccountScope address={account} signedOut={opened}>
      <Stack.Screen options={{ headerLargeTitleEnabled: false }} />
      <Stack.Title>{title ?? ""}</Stack.Title>
      <AccountSettings />
    </AccountScope>
  );
}
