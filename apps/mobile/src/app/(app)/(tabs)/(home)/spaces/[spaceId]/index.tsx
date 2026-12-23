import type { Space as SpaceInfo } from "@decentralized-convex/messages";
import { useState } from "react";
import { Alert, Platform, useColorScheme } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import PersonAdd from "@expo/material-symbols/person_add.xml";
import { FieldGroup, Text } from "@expo/ui";

import { ListItem } from "~/components/list-item";
import { NavigationRow } from "~/components/navigation-row";
import { SectionHeaderWithEdit } from "~/components/section-header";
import { addsToSpaceEmoji } from "~/features/emoji-picker/custom-emoji";
import { useCustomEmoji } from "~/features/emoji-picker/use-custom-emoji";
import { AccountScope, useAccount } from "~/features/messaging/account";
import { ALERT_CHOICES, spaceAlerts } from "~/features/messaging/alerts";
import {
  memberCount,
  useSpace,
  useSpaceActions,
  useSpaceInviteLinks,
} from "~/features/messaging/spaces";
import { pinnedChannels, useChannelRow } from "~/features/spaces/channel-rows";
import { useCreateInviteLink } from "~/features/spaces/invite-links-section";
import { can } from "~/features/spaces/permissions";
import { markLeaving } from "~/features/spaces/removal";
import { SpacePageList } from "~/features/spaces/space-page-list";
import { nativeColors } from "~/lib/colors";

export default function SpaceScreen() {
  const { account, spaceId } = useLocalSearchParams<{
    /** The signed-in account this space is opened as. */
    account?: string;
    spaceId: string;
  }>();
  return (
    <AccountScope address={account}>
      <Space spaceId={spaceId} />
    </AccountScope>
  );
}

/**
 * The space's name once it has shown, and whether it has gone since (the
 * app's `useRemovedFromSpace` takes them back to Home then).
 */
function useGoneAfterShowing({
  isLoading,
  space,
}: ReturnType<typeof useSpace>) {
  const [name, setName] = useState<string>();
  if (space !== undefined && space.name !== name) setName(space.name);
  return {
    gone: name !== undefined && !isLoading && space === undefined,
    name,
  };
}

function Space({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const { address } = useAccount();
  const found = useSpace(spaceId);
  const { isLoading, space } = found;
  const { removeMember } = useSpaceActions();
  const removed = useGoneAfterShowing(found);

  // An empty header until it's known which kind the space has: a name
  // here would only go away again over a space with pictures.
  if (isLoading)
    return <Stack.Screen options={{ headerLargeTitleEnabled: false }} />;
  // Gone after showing, the header stays as it was while the screen closes:
  // changing it then crashes Android's screen stack.
  if (removed.gone) return <Stack.Title>{removed.name}</Stack.Title>;
  if (space === undefined) return <Stack.Title>Space Not Found</Stack.Title>;

  function leave(name: string) {
    Alert.alert(`Leave ${name}?`, undefined, [
      { style: "cancel", text: "Cancel" },
      {
        onPress: () => {
          markLeaving(address, spaceId);
          removeMember.mutate({ accountId: address, spaceId });
          // Back to Home, wherever the space was opened from.
          router.dismissTo("/");
        },
        style: "destructive",
        text: "Leave",
      },
    ]);
  }

  return <SpacePage space={space} onLeave={() => leave(space.name)} />;
}

/** A loaded space's page. */
function SpacePage({
  onLeave,
  space,
}: {
  onLeave: () => void;
  space: SpaceInfo;
}) {
  // A space with a photo or banner draws its own header, whose name moves
  // up into the native one as it scrolls under it.
  const header = space.bannerUrl !== undefined || space.photoUrl !== undefined;
  const [collapsed, setCollapsed] = useState(false);
  const pinned = pinnedChannels(space);
  const title = pinned[0]?.pinned === true ? "Pinned" : "Channels";
  const channelRow = useChannelRow(space);
  const router = useRouter();
  const { address: account } = useAccount();

  function editPins() {
    router.push({
      params: { account, spaceId: space.spaceId },
      pathname: "/spaces/[spaceId]/pinned",
    });
  }

  return (
    <>
      <Stack.Screen options={{ headerLargeTitleEnabled: !header }} />
      <Stack.Title>{header && !collapsed ? "" : space.name}</Stack.Title>
      {can(space, "invite") && <CreateInvite spaceId={space.spaceId} />}
      {/* Fades in once loaded instead of popping in. */}
      <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1 }}>
        <SpacePageList header={header} space={space} onCollapse={setCollapsed}>
          <FieldGroup.Section title={title}>
            {can(space, "manageChannels") && (
              <FieldGroup.SectionHeader>
                <SectionHeaderWithEdit title={title} onEdit={editPins} />
              </FieldGroup.SectionHeader>
            )}
            {pinned.map(channelRow)}
          </FieldGroup.Section>
          <PageRows space={space} />
          <ManageRows space={space} />
          {space.role !== "owner" && (
            <FieldGroup.Section>
              {/* The whole row takes the tap, like Create Invite Link. */}
              <ListItem onPress={onLeave}>
                <Text textStyle={{ color: nativeColors.destructive }}>
                  Leave Space
                </Text>
              </ListItem>
            </FieldGroup.Section>
          )}
        </SpacePageList>
      </Animated.View>
    </>
  );
}

/** Makes an invite link and opens it to share, from the header. */
function CreateInvite({ spaceId }: { spaceId: string }) {
  const create = useCreateInviteLink(spaceId);
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button
        icon={Platform.OS === "ios" ? "person.badge.plus" : PersonAdd}
        accessibilityLabel="Create Invite"
        onPress={create}
      />
    </Stack.Toolbar>
  );
}

/**
 * Rows to the space's other pages: Text Channels, Members, Notifications,
 * Emojis, and Invite Links (for people who can invite or have links).
 */
function PageRows({ space }: { space: SpaceInfo }) {
  const router = useRouter();
  const { address: account } = useAccount();
  const { spaceId } = space;
  const alerts = ALERT_CHOICES.find(
    (choice) => choice.value === spaceAlerts(space),
  );
  const showsEmoji = useShowsEmoji(space);
  const links = useSpaceInviteLinks(spaceId).links.length;
  const dark = useColorScheme() === "dark";
  const params = { account, spaceId };
  return (
    <FieldGroup.Section>
      <NavigationRow
        besideTiles
        icon={{ android: "tag", ios: "number" }}
        label="Text Channels"
        value={memberCount(space.channels.length, space.moreChannels === true)}
        onPress={() =>
          router.push({ params, pathname: "/spaces/[spaceId]/channels" })
        }
      />
      <NavigationRow
        besideTiles
        icon={{ android: "group", ios: "person.2" }}
        label="Members"
        value={memberCount(space.members.length, space.moreMembers === true)}
        onPress={() =>
          router.push({ params, pathname: "/spaces/[spaceId]/members" })
        }
      />
      <NavigationRow
        besideTiles
        icon={{ android: "notifications", ios: "bell" }}
        label="Notifications"
        value={alerts?.label}
        onPress={() =>
          router.push({ params, pathname: "/spaces/[spaceId]/notifications" })
        }
      />
      {showsEmoji && (
        <NavigationRow
          besideTiles
          // iOS fills the face in dark mode, unless it's the inverse one.
          icon={{
            android: "add_reaction",
            ios: dark ? "face.smiling.inverse" : "face.smiling",
          }}
          label="Emojis"
          onPress={() => router.push({ params, pathname: "/custom-emoji" })}
        />
      )}
      {(can(space, "invite") || links > 0) && (
        <NavigationRow
          besideTiles
          icon={{ android: "link", ios: "link" }}
          label="Invite Links"
          value={links > 0 ? String(links) : undefined}
          onPress={() =>
            router.push({ params, pathname: "/spaces/[spaceId]/invite-links" })
          }
        />
      )}
    </FieldGroup.Section>
  );
}

/** Rows for running it: Space Settings (`editSpace`) and Roles (`manageRoles`). */
function ManageRows({ space }: { space: SpaceInfo }) {
  const router = useRouter();
  const { address: account } = useAccount();
  const params = { account, spaceId: space.spaceId };
  if (!can(space, "editSpace") && !can(space, "manageRoles")) return null;
  return (
    <FieldGroup.Section>
      {can(space, "editSpace") && (
        <NavigationRow
          besideTiles
          icon={{ android: "settings", ios: "gearshape" }}
          label="Space Settings"
          onPress={() =>
            router.push({ params, pathname: "/spaces/[spaceId]/settings" })
          }
        />
      )}
      {can(space, "manageRoles") && (
        <NavigationRow
          besideTiles
          icon={{
            android: "shield_person",
            ios: "person.badge.shield.checkmark",
          }}
          label="Roles"
          onPress={() =>
            router.push({ params, pathname: "/spaces/[spaceId]/roles" })
          }
        />
      )}
    </FieldGroup.Section>
  );
}

/**
 * Whether to list the space's emoji: members on its host with `addEmoji`
 * add to them; others see them once there are some.
 */
function useShowsEmoji(space: SpaceInfo) {
  const { address: account } = useAccount();
  const emoji = useCustomEmoji(space.spaceId);
  const adds =
    addsToSpaceEmoji(account, space.spaceId) && can(space, "addEmoji");
  return adds || (emoji?.length ?? 0) > 0;
}
