import type { Channel, Space } from "@decentralized-convex/messages";
import { useRef, useState } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { FieldGroup } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { OptimisticSwitch } from "~/components/optimistic-switch";
import { TextInput } from "~/components/text-input";
import { useAccount } from "~/features/messaging/account";
import { useChannelSettings } from "~/features/messaging/channel-settings";
import { useSpaceUpdates } from "~/features/messaging/space-updates";
import { ChannelPhotoSection } from "~/features/spaces/channel-photo-section";
import { alertInboxFull, inboxFull } from "~/features/spaces/join-settings";
import { homeOnHost } from "~/features/spaces/permissions";
import { usePictureEditor } from "~/features/spaces/picture-editor";
import { isPinned, pinsOf, setPinned } from "~/features/spaces/pins";
import { useChannelSearch } from "~/features/spaces/space-search";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { dismissKeyboardOnScroll } from "~/lib/ui-modifiers";

/**
 * A channel's photo, name, whether everyone has it pinned, and what new
 * members start with (`manageChannels`). Opened from the channel's menu
 * in its space (`inTab`, in Home's stack) or from its info screen.
 */
export function ChannelSettingsScreen({ inTab = false }: { inTab?: boolean }) {
  const { conversationId, name } = useLocalSearchParams<{
    conversationId: string;
    /** Its name when opened, to find it if the space hasn't loaded it. */
    name: string;
  }>();
  return (
    <SpaceSubpage title="Channel Settings">
      {(space) => (
        <Found
          conversationId={conversationId}
          inTab={inTab}
          name={name}
          space={space}
        />
      )}
    </SpaceSubpage>
  );
}

/** The channel from the space's first page or pins, else the host. */
function Found({
  conversationId,
  inTab,
  name,
  space,
}: {
  conversationId: string;
  inTab: boolean;
  name: string;
  space: Space;
}) {
  const loaded = [
    ...space.channels,
    ...pinsOf(space, "you"),
    ...pinsOf(space, "everyone"),
  ].find((item) => item.conversationId === conversationId);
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
  return <ChannelSettings channel={shown} inTab={inTab} space={space} />;
}

function ChannelSettings({
  channel,
  inTab,
  space,
}: {
  channel: Channel;
  inTab: boolean;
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
      <FieldList
        clearsNavigationBar
        clearsTabBar={inTab}
        modifiers={dismissKeyboardOnScroll}
      >
        {homeOnHost(address, space.spaceId) && (
          <ChannelPhotoSection name={channel.name} photo={photo} />
        )}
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
  const settings = useChannelSettings();
  return (
    <OptimisticSwitch
      label="Pin for Everyone"
      value={isPinned(channel, "everyone")}
      onChange={(pinned) =>
        setPinned({ channel, pinned, scope: "everyone", settings, space })
      }
    />
  );
}
