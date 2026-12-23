import { Alert } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Stack, useLocalSearchParams } from "expo-router";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { addsToSpaceEmoji } from "~/features/emoji-picker/custom-emoji";
import {
  AddEmojiSection,
  EmojiSetSection,
} from "~/features/emoji-picker/emoji-set-section";
import { useAddEmoji } from "~/features/emoji-picker/use-add-emoji";
import {
  useCustomEmoji,
  useCustomEmojiActions,
  usePendingEmoji,
} from "~/features/emoji-picker/use-custom-emoji";
import { AccountScope, useAccount } from "~/features/messaging/account";
import { useSpace } from "~/features/messaging/spaces";
import { can } from "~/features/spaces/permissions";

/**
 * Your custom emoji, or a space's (`spaceId`). You add to and remove from
 * your own. In a space, members on its host with `addEmoji` add
 * (`addsToSpaceEmoji`), and `manageEmoji` removes.
 */
function EmojiSet({
  canAdd,
  canRemove,
  spaceId,
}: {
  canAdd: boolean;
  canRemove: boolean;
  spaceId?: string;
}) {
  const { address } = useAccount();
  const emoji = useCustomEmoji(spaceId);
  const pending = usePendingEmoji(spaceId ?? address);
  const { remove } = useCustomEmojiActions(spaceId);
  const add = useAddEmoji(spaceId);
  if (emoji === undefined) return null;

  return (
    <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1 }}>
      <NativeHost style={{ flex: 1 }}>
        <FieldList>
          {canAdd && <AddEmojiSection onAdd={() => void add()} />}
          <EmojiSetSection
            emoji={emoji}
            pending={pending}
            onRemove={
              canRemove
                ? (each) =>
                    remove.mutate(
                      { id: each.id },
                      {
                        onError: () =>
                          Alert.alert(
                            "Couldn't Remove Emoji",
                            "Try again in a moment.",
                          ),
                      },
                    )
                : undefined
            }
          />
        </FieldList>
      </NativeHost>
    </Animated.View>
  );
}

/** A space's set, as what you may do there allows. */
function SpaceEmojiSet({ spaceId }: { spaceId: string }) {
  const { address } = useAccount();
  const { space } = useSpace(spaceId);
  if (space === undefined) return null;
  return (
    <EmojiSet
      canAdd={addsToSpaceEmoji(address, spaceId) && can(space, "addEmoji")}
      canRemove={can(space, "manageEmoji")}
      spaceId={spaceId}
    />
  );
}

export default function CustomEmojiScreen() {
  const { account, spaceId } = useLocalSearchParams<{
    /** The signed-in account it's opened as. */
    account?: string;
    spaceId?: string;
  }>();
  return (
    <AccountScope address={account}>
      <Stack.Screen options={{ headerLargeTitleEnabled: false }} />
      <Stack.Title>Emojis</Stack.Title>
      {spaceId === undefined ? (
        <EmojiSet canAdd canRemove />
      ) : (
        <SpaceEmojiSet spaceId={spaceId} />
      )}
    </AccountScope>
  );
}
