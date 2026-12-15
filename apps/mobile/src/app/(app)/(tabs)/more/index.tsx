import { useRouter } from "expo-router";
import { FieldGroup } from "@expo/ui";

import { showActionSheet } from "~/components/action-sheet";
import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { NavigationRow } from "~/components/navigation-row";
import { TabTitle } from "~/components/tab-title";
import { useAccounts } from "~/features/messaging/account";
import { AccountsSection } from "~/features/settings/accounts-section";

/**
 * The More tab: your accounts, then emoji, settings, notifications, and about,
 * each on its own screen, with room for more (contacts) as the app grows.
 */
export default function MoreScreen() {
  const router = useRouter();
  const accounts = useAccounts();

  function openEmoji(account: string) {
    router.push({ params: { account }, pathname: "/custom-emoji" });
  }

  /** Your custom emoji, after asking whose with two or more accounts. */
  function chooseEmoji() {
    const [only] = accounts;
    if (accounts.length === 1 && only !== undefined) {
      openEmoji(only.address);
      return;
    }
    showActionSheet(
      accounts.map((each) => ({
        label: each.address,
        onPress: () => openEmoji(each.address),
      })),
      "Whose Emoji?",
    );
  }

  return (
    <>
      <TabTitle title="More" />
      <NativeHost style={{ flex: 1 }}>
        <FieldList>
          <AccountsSection />
          <FieldGroup.Section>
            <NavigationRow
              icon={{ android: "add_reaction", ios: "face.smiling.inverse" }}
              label="Emoji"
              onPress={chooseEmoji}
            />
            <NavigationRow
              icon={{ android: "settings", ios: "gearshape.fill" }}
              label="Settings"
              onPress={() => router.push("/more/settings")}
            />
            <NavigationRow
              icon={{ android: "notifications", ios: "bell.badge.fill" }}
              label="Notifications"
              onPress={() => router.push("/more/notifications")}
            />
          </FieldGroup.Section>
          <FieldGroup.Section>
            <NavigationRow
              icon={{ android: "info", ios: "info.circle.fill" }}
              label="About"
              onPress={() => router.push("/more/about")}
            />
          </FieldGroup.Section>
        </FieldList>
      </NativeHost>
    </>
  );
}
