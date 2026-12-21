import type { Space as SpaceInfo } from "@decentralized-convex/messages";
import { useState } from "react";
import { Alert } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Button, FieldGroup, Text } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { ListItem } from "~/components/list-item";
import { NativeHost } from "~/components/native-host";
import { NavigationRow } from "~/components/navigation-row";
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
import { ChannelRows, pinnedChannels } from "~/features/spaces/channel-rows";
import { useCreateInviteLink } from "~/features/spaces/invite-links-section";
import { can } from "~/features/spaces/permissions";
import { markLeaving } from "~/features/spaces/removal";
import { SpaceHeader } from "~/features/spaces/space-header";
import { nativeColors } from "~/lib/colors";
import {
  fillWidth,
  plainRow,
  prominentButton,
  underStatusBar,
} from "~/lib/ui-modifiers";

export default function SpaceScreen() {
  const { account, name, spaceId } = useLocalSearchParams<{
    /** The signed-in account this space is opened as. */
    account?: string;
    name?: string;
    spaceId: string;
  }>();
  return (
    <AccountScope address={account}>
      <Space name={name} spaceId={spaceId} />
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

function Space({ name, spaceId }: { name?: string; spaceId: string }) {
  const router = useRouter();
  const { address } = useAccount();
  const found = useSpace(spaceId);
  const { isLoading, space } = found;
  const links = useSpaceInviteLinks(spaceId);
  const { removeMember } = useSpaceActions();
  const removed = useGoneAfterShowing(found);

  // Wait for the links too (unless the space is gone), so they don't pop in.
  if (isLoading || (space !== undefined && links.isLoading))
    return <Stack.Title>{name ?? ""}</Stack.Title>;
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

  return (
    <SpacePage
      links={links.links.length}
      space={space}
      onLeave={() => leave(space.name)}
    />
  );
}

/** A loaded space's page. */
function SpacePage({
  links,
  onLeave,
  space,
}: {
  links: number;
  onLeave: () => void;
  space: SpaceInfo;
}) {
  // A space with a photo or banner draws its own header.
  const header = space.bannerUrl !== undefined || space.photoUrl !== undefined;
  return (
    <>
      {/* With pictures, the page draws the name itself (`SpaceHeader`). */}
      <Stack.Screen options={{ headerLargeTitleEnabled: !header }} />
      <Stack.Title>{header ? "" : space.name}</Stack.Title>
      {/* Fades in once loaded instead of popping in. */}
      <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1 }}>
        <NativeHost style={{ flex: 1 }}>
          <FieldList
            clearsTabBar
            modifiers={space.bannerUrl === undefined ? [] : underStatusBar}
          >
            {header && <SpaceHeader space={space} />}
            {can(space, "invite") && <CreateInvite spaceId={space.spaceId} />}
            <FieldGroup.Section>
              <ChannelRows channels={pinnedChannels(space)} space={space} />
            </FieldGroup.Section>
            <PageRows links={links} space={space} />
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
          </FieldList>
        </NativeHost>
      </Animated.View>
    </>
  );
}

/** Makes an invite link and opens it to share. */
function CreateInvite({ spaceId }: { spaceId: string }) {
  const create = useCreateInviteLink(spaceId);
  return (
    <FieldGroup.Section>
      <Button
        variant="filled"
        modifiers={[...prominentButton, ...plainRow]}
        onPress={create}
      >
        <Text
          modifiers={fillWidth}
          textStyle={{ fontSize: 17, fontWeight: "600", textAlign: "center" }}
        >
          Create Invite
        </Text>
      </Button>
    </FieldGroup.Section>
  );
}

/**
 * Rows to the space's other pages: Text Channels, Members, Notifications,
 * Invite Links (for people who can invite or have links), Space Settings
 * (`editSpace`), Roles (`manageRoles`), and Emojis.
 */
function PageRows({ links, space }: { links: number; space: SpaceInfo }) {
  const router = useRouter();
  const { address: account } = useAccount();
  const { spaceId } = space;
  const alerts = ALERT_CHOICES.find(
    (choice) => choice.value === spaceAlerts(space),
  );
  const params = { account, spaceId };
  return (
    <FieldGroup.Section>
      <NavigationRow
        icon={{ android: "tag", ios: "number" }}
        label="Text Channels"
        value={memberCount(space.channels.length, space.moreChannels === true)}
        onPress={() =>
          router.push({ params, pathname: "/spaces/[spaceId]/channels" })
        }
      />
      <NavigationRow
        icon={{ android: "group", ios: "person.2" }}
        label="Members"
        value={memberCount(space.members.length, space.moreMembers === true)}
        onPress={() =>
          router.push({ params, pathname: "/spaces/[spaceId]/members" })
        }
      />
      <NavigationRow
        icon={{ android: "notifications", ios: "bell" }}
        label="Notifications"
        value={alerts?.label}
        onPress={() =>
          router.push({ params, pathname: "/spaces/[spaceId]/notifications" })
        }
      />
      {(can(space, "invite") || links > 0) && (
        <NavigationRow
          icon={{ android: "link", ios: "link" }}
          label="Invite Links"
          value={links > 0 ? String(links) : undefined}
          onPress={() =>
            router.push({ params, pathname: "/spaces/[spaceId]/invite-links" })
          }
        />
      )}
      {can(space, "editSpace") && (
        <NavigationRow
          icon={{ android: "settings", ios: "gearshape" }}
          label="Space Settings"
          onPress={() =>
            router.push({ params, pathname: "/spaces/[spaceId]/settings" })
          }
        />
      )}
      {can(space, "manageRoles") && (
        <NavigationRow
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
      <EmojisRow space={space} />
    </FieldGroup.Section>
  );
}

/**
 * The space's emoji: members on its host with `addEmoji` add to them;
 * others see them once there are some.
 */
function EmojisRow({ space }: { space: SpaceInfo }) {
  const router = useRouter();
  const { address: account } = useAccount();
  const { spaceId } = space;
  const emoji = useCustomEmoji(spaceId);
  const adds = addsToSpaceEmoji(account, spaceId) && can(space, "addEmoji");
  if (!adds && !emoji?.length) return null;
  return (
    <NavigationRow
      icon={{ android: "add_reaction", ios: "face.smiling.inverse" }}
      label="Emojis"
      onPress={() =>
        router.push({ params: { account, spaceId }, pathname: "/custom-emoji" })
      }
    />
  );
}
