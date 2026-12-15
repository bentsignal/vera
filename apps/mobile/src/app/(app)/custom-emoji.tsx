import { Alert } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Stack, useLocalSearchParams } from "expo-router";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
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

/**
 * Your custom emoji, or a space's (`spaceId`), and for whoever can change
 * the set (`canManage`: you, or the space's owner), a way to add and
 * remove them.
 */
function EmojiSet({
  canManage,
  spaceId,
}: {
  canManage: boolean;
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
          {canManage && <AddEmojiSection onAdd={() => void add()} />}
          <EmojiSetSection
            emoji={emoji}
            pending={pending}
            onRemove={
              canManage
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

export default function CustomEmojiScreen() {
  const { account, manage, spaceId } = useLocalSearchParams<{
    /** The signed-in account it's opened as. */
    account?: string;
    /** "1" when the account can change a space's set (its owner). */
    manage?: string;
    spaceId?: string;
  }>();
  return (
    <AccountScope address={account}>
      <Stack.Screen options={{ headerLargeTitleEnabled: false }} />
      <Stack.Title>Emojis</Stack.Title>
      <EmojiSet
        canManage={spaceId === undefined || manage === "1"}
        spaceId={spaceId}
      />
    </AccountScope>
  );
}
