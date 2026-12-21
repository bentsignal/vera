import type { Channel, Space } from "@decentralized-convex/messages";
import { useRef, useState } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { MAX_PINNED_CHANNELS } from "@decentralized-convex/messages";
import { FieldGroup } from "@expo/ui";

import { Avatar } from "~/components/avatar";
import { FieldList } from "~/components/field-list";
import { ListItem } from "~/components/list-item";
import { NativeHost } from "~/components/native-host";
import { OptimisticSwitch } from "~/components/optimistic-switch";
import { SymbolIcon } from "~/components/symbol-icon";
import { TextInput } from "~/components/text-input";
import { useAccount } from "~/features/messaging/account";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { useSpaceUpdates } from "~/features/messaging/space-updates";
import { alertInboxFull, inboxFull } from "~/features/spaces/join-settings";
import { homeOnHost } from "~/features/spaces/permissions";
import { usePictureEditor } from "~/features/spaces/picture-editor";
import { useChannelSearch } from "~/features/spaces/space-search";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { dismissKeyboardOnScroll } from "~/lib/ui-modifiers";

/**
 * A channel's name, photo, place on the space's page, and what new
 * members start with (`manageChannels`).
 */
export default function ChannelSettingsScreen() {
  const { conversationId, name } = useLocalSearchParams<{
    conversationId: string;
    /** Its name when opened, to find it if the space hasn't loaded it. */
    name: string;
  }>();
  return (
    <SpaceSubpage title="Channel Settings">
      {(space) => (
        <Found conversationId={conversationId} name={name} space={space} />
      )}
    </SpaceSubpage>
  );
}

/** The channel from the space's first page or pins, else the host. */
function Found({
  conversationId,
  name,
  space,
}: {
  conversationId: string;
  name: string;
  space: Space;
}) {
  const loaded = [...space.channels, ...(space.pinnedChannels ?? [])].find(
    (item) => item.conversationId === conversationId,
  );
  const searched = useChannelSearch(
    space.spaceId,
    loaded === undefined ? name : "",
  ).data?.find((item) => item.conversationId === conversationId);
  // Kept once found, so a rename doesn't lose it from the search.
  const [last, setLast] = useState<Channel>();
  const channel = loaded ?? searched;
  if (
    channel !== undefined &&
    JSON.stringify(channel) !== JSON.stringify(last)
  ) {
    setLast(channel);
  }
  const shown = channel ?? last;
  if (shown === undefined) return null;
  return <ChannelSettings channel={shown} space={space} />;
}

function ChannelSettings({
  channel,
  space,
}: {
  channel: Channel;
  space: Space;
}) {
  const { address } = useAccount();
  const { updateChannel } = useSpaceUpdates();
  const { conversationId } = channel;
  const typed = useRef<string>(undefined);
  const photo = usePictureEditor({
    crop: "square",
    noun: "Photo",
    save: (photoUrl) => updateChannel.mutateAsync({ conversationId, photoUrl }),
    url: channel.photoUrl,
  });

  function rename() {
    const name = typed.current?.trim() ?? "";
    if (name.length === 0 || name === channel.name) return;
    void updateChannel
      .mutateAsync({ conversationId, name })
      .catch(() =>
        Alert.alert("Couldn't Rename Channel", "Try again in a moment."),
      );
  }

  function change(fields: { joinMuted?: boolean; joinShowsInInbox?: boolean }) {
    return updateChannel
      .mutateAsync({ conversationId, ...fields })
      .catch((error: unknown) => {
        Alert.alert("Couldn't Change Channel", "Try again.");
        throw error;
      });
  }

  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsTabBar modifiers={dismissKeyboardOnScroll}>
        <FieldGroup.Section title="Name">
          <TextInput
            autoCapitalize="none"
            defaultValue={channel.name}
            placeholder="channel-name"
            onChangeText={(text) => {
              typed.current = text;
            }}
            onBlur={rename}
            onSubmitEditing={rename}
          />
        </FieldGroup.Section>
        <FieldGroup.Section>
          {homeOnHost(address, space.spaceId) && (
            <ListItem
              leading={
                photo.shown === null ? (
                  <SymbolIcon
                    name={{ android: "tag", ios: "number" }}
                    size={20}
                    tintColorClassName="accent-accent"
                  />
                ) : (
                  <Avatar name={channel.name} size="icon" uri={photo.shown} />
                )
              }
              onPress={photo.edit}
            >
              Photo
            </ListItem>
          )}
          <PinSwitch channel={channel} space={space} />
        </FieldGroup.Section>
        <FieldGroup.Section title="For New Members">
          <OptimisticSwitch
            label="Show in Inbox"
            value={channel.joinShowsInInbox !== false}
            onChange={(on) => {
              if (on && inboxFull(space, conversationId)) {
                alertInboxFull();
                return Promise.reject(new Error("TOO_MANY_INBOX_CHANNELS"));
              }
              return change({ joinShowsInInbox: on });
            }}
          />
          <OptimisticSwitch
            label="Start Muted"
            value={channel.joinMuted === true}
            onChange={(on) => change({ joinMuted: on })}
          />
        </FieldGroup.Section>
      </FieldList>
    </NativeHost>
  );
}

function PinSwitch({ channel, space }: { channel: Channel; space: Space }) {
  const { pinChannel } = useChannelSettings();
  const { conversationId } = channel;
  return (
    <OptimisticSwitch
      label="Pin to Space Page"
      value={channel.pinned === true}
      onChange={(pinned) => {
        if (
          pinned &&
          (space.pinnedChannels ?? []).length >= MAX_PINNED_CHANNELS
        ) {
          Alert.alert(
            "Can't Pin Channel",
            `A space pins up to ${MAX_PINNED_CHANNELS} channels.`,
          );
          return Promise.reject(new Error("TOO_MANY_PINNED"));
        }
        return pinChannel
          .mutateAsync({ conversationId, pinned })
          .catch((error: unknown) => {
            Alert.alert("Couldn't Change Channel", "Try again.");
            throw error;
          });
      }}
    />
  );
}
