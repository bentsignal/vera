import { Alert } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import {
  MAX_ACCOUNT_EMOJI,
  MAX_SPACE_EMOJI,
} from "@decentralized-convex/messages";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import {
  pickEmojiImage,
  setFull,
} from "~/features/emoji-picker/add-custom-emoji";
import {
  AddEmojiSection,
  EmojiSetSection,
} from "~/features/emoji-picker/emoji-set-section";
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
  const router = useRouter();
  const { address } = useAccount();
  const emoji = useCustomEmoji(spaceId);
  const pending = usePendingEmoji(spaceId ?? address);
  const { remove } = useCustomEmojiActions(spaceId);
  if (emoji === undefined) return null;
  const limit = spaceId === undefined ? MAX_ACCOUNT_EMOJI : MAX_SPACE_EMOJI;

  async function add() {
    if (emoji !== undefined && emoji.length + pending.length >= limit) {
      setFull(limit);
      return;
    }
    const picked = await pickEmojiImage().catch(() => null);
    if (picked === null) return;
    const { image, original } = picked;
    router.push({
      params: {
        account: address,
        mimeType: image.mimeType,
        name: image.name,
        original: original.uri,
        size: String(image.size),
        uri: image.uri,
        ...(spaceId === undefined ? {} : { spaceId }),
      },
      pathname: "/new-emoji",
    });
  }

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
      <Stack.Title>Emoji</Stack.Title>
      <EmojiSet
        canManage={spaceId === undefined || manage === "1"}
        spaceId={spaceId}
      />
    </AccountScope>
  );
}
