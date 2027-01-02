import type { ComponentProps } from "react";
import { Platform } from "react-native";
import { Stack } from "expo-router";

import { useFormScreenOptions } from "~/components/form-screen-options";
import { dismissKeyboardOnSheetSwipe } from "~/features/compose/sheet";
import { AccountScope, useAccounts } from "~/features/messaging/account";
import { useEnsureProfile } from "~/features/messaging/directory";
import { useAppBadge } from "~/features/notifications/badge";
import {
  useNotificationRouting,
  usePushRegistration,
} from "~/features/notifications/push";
import { ShortcutChats, useShortcuts } from "~/features/shortcuts/shortcuts";
import { useRemovedFromSpace } from "~/features/spaces/use-removed-from-space";

export const unstable_settings = { anchor: "(tabs)" };

/**
 * A sheet whose action (Create, Add) is a toolbar button. iOS shows it as a
 * half-height sheet; Android's sheet has no header, so the button would be
 * missing, and there it's a full modal with a header instead.
 */
/** A group adds people straight in; a space invites them. */
function addPeopleOptions({ route }: { route: { params?: object } }) {
  return {
    ...TOOLBAR_SHEET,
    title:
      route.params !== undefined && "conversationId" in route.params
        ? "Add People"
        : "Invite People",
  };
}

const TOOLBAR_SHEET =
  Platform.OS === "ios"
    ? {
        presentation: "formSheet" as const,
        sheetAllowedDetents: [0.5, 1],
        sheetGrabberVisible: true,
      }
    : { presentation: "modal" as const };

const NEW_EMOJI_OPTIONS = { ...TOOLBAR_SHEET, title: "New Emoji" };

/** Keeps one signed-in account's profile and notifications set up. */
function AccountUpkeep() {
  useEnsureProfile();
  usePushRegistration();
  return null;
}

export default function AppLayout() {
  const accounts = useAccounts();
  useNotificationRouting();
  useShortcuts();
  useAppBadge();
  useRemovedFromSpace();
  return (
    <>
      {accounts.map((account) => (
        <AccountScope key={account.address} address={account.address}>
          <AccountUpkeep />
        </AccountScope>
      ))}
      <ShortcutChats />
      <AppStack />
    </>
  );
}

/**
 * Every emoji, to react with. It draws its own search and section bar, as
 * the reactions sheet draws its tabs.
 */
const EMOJI_PICKER_OPTIONS = {
  headerShown: false,
  presentation: "formSheet",
  sheetAllowedDetents: [0.6, 1],
  sheetGrabberVisible: true,
  title: "Emoji",
} satisfies ComponentProps<typeof Stack.Screen>["options"];

/** A page topped by its `ProfileCard`, which runs up under the header. */
const CARD_PAGE = {
  headerTransparent: Platform.OS === "ios",
  title: "",
} satisfies ComponentProps<typeof Stack.Screen>["options"];

/**
 * A space's forms opened from outside Home's stack (someone's Roles, a
 * channel's info), so they don't jump to the Home tab.
 */
const SPACE_FORMS = [
  "member-roles",
  "channel-settings",
  "space-members",
  "space-roles",
  "space-role",
] as const;

function AppStack() {
  const formScreen = useFormScreenOptions();
  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: "minimal" }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="conversation/[conversationId]"
        // The screen draws its own iMessage-style header, with messages
        // scrolling under it. Swiping back still works without the bar.
        options={{ headerShown: false, title: "" }}
      />
      <Stack.Screen
        name="thread/[threadId]"
        // Like a conversation, it draws its own header.
        options={{ headerShown: false, title: "" }}
      />
      <Stack.Screen
        name="conversation-info/[conversationId]"
        options={CARD_PAGE}
      />
      <Stack.Screen
        name="conversation-threads/[conversationId]"
        options={{ ...formScreen, title: "Threads" }}
      />
      <Stack.Screen name="profile/[address]" options={CARD_PAGE} />
      {SPACE_FORMS.map((name) => (
        <Stack.Screen key={name} name={name} options={formScreen} />
      ))}
      <Stack.Screen
        name="affiliated"
        options={{
          headerShown: false,
          presentation: "formSheet",
          sheetAllowedDetents: "fitToContents",
          sheetGrabberVisible: true,
        }}
      />
      <Stack.Screen
        name="reactions"
        // The sheet draws its own title and tabs: a native header floats
        // over the top of a sheet's content and hid the tabs.
        options={{
          headerShown: false,
          presentation: "formSheet",
          sheetAllowedDetents: [0.5, 1],
          sheetGrabberVisible: true,
          title: "Reactions",
        }}
      />
      <Stack.Screen name="emoji-picker" options={EMOJI_PICKER_OPTIONS} />
      <Stack.Screen name="dev-seed" options={{ headerShown: false }} />
      <Stack.Screen name="dev-native-list" options={{ headerShown: false }} />
      <Stack.Screen
        name="media"
        options={{
          // The screen fades itself in and animates its own closing (a photo
          // carries on off the screen after a swipe), then closes at once; a
          // closing animation here would fight the swipe.
          animation: "none",
          headerShown: false,
          // Transparent so the conversation shows through as a photo is
          // swiped away; the viewer draws its own black backdrop.
          presentation: "transparentModal",
        }}
      />
      <Stack.Screen
        name="new-message"
        // Its own stack: Group continues to a name step.
        options={{ headerShown: false, presentation: "modal" }}
        listeners={dismissKeyboardOnSheetSwipe}
      />
      <Stack.Screen
        name="add-account"
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen
        name="new-space"
        // Its own stack: the name, then the people to invite.
        options={{ headerShown: false, presentation: "modal" }}
        listeners={dismissKeyboardOnSheetSwipe}
      />
      <Stack.Screen
        name="new-channel"
        options={{ ...TOOLBAR_SHEET, title: "New Channel" }}
      />
      <Stack.Screen name="new-emoji" options={NEW_EMOJI_OPTIONS} />
      <Stack.Screen
        name="add-people"
        options={addPeopleOptions}
        listeners={dismissKeyboardOnSheetSwipe}
      />
      <Stack.Screen
        name="invite-link"
        options={{
          presentation: "formSheet",
          sheetAllowedDetents: [0.5, 1],
          sheetGrabberVisible: true,
          title: "Invite Link",
        }}
      />
      <Stack.Screen
        name="join/[code]"
        options={{
          headerShown: false,
          presentation: "formSheet",
          sheetAllowedDetents: "fitToContents",
          sheetGrabberVisible: true,
        }}
      />
    </Stack>
  );
}
