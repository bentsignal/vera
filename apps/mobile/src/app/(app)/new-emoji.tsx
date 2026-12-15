import { Image } from "expo-image";
import { useRef, useState } from "react";
import { Alert } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { CUSTOM_EMOJI_NAME, customEmojiText } from "@decentralized-convex/messages";
import { FieldGroup, Text } from "@expo/ui";

import { ListItem } from "~/components/list-item";
import { NativeHost } from "~/components/native-host";
import { TextInput } from "~/components/text-input";
import { sheetIcons } from "~/features/compose/sheet";
import { useAddCustomEmoji } from "~/features/emoji-picker/add-custom-emoji";
import { suggestedName, typedName } from "~/features/emoji-picker/custom-emoji";
import {
  useCustomEmoji,
  usePendingEmoji,
} from "~/features/emoji-picker/use-custom-emoji";
import { AccountScope, useAccount } from "~/features/messaging/account";

const PREVIEW = 40;

interface Picked {
  readonly mimeType: string;
  readonly name: string;
  readonly size: number;
  readonly uri: string;
}

/**
 * Names a picked image and adds it to your custom emoji, or a space's.
 * The sheet closes as it adds; the emoji shows at once.
 */
function NewEmoji({ image, spaceId }: { image: Picked; spaceId?: string }) {
  const router = useRouter();
  const { address } = useAccount();
  const set = useCustomEmoji(spaceId);
  const pending = usePendingEmoji(spaceId ?? address);
  const addEmoji = useAddCustomEmoji(spaceId);
  const [typed, setTyped] = useState(() => suggestedName(image.name));
  const name = typedName(typed);
  const valid = CUSTOM_EMOJI_NAME.test(name);
  // The sheet closes as it adds; a second tap must not add another.
  const added = useRef(false);

  function add() {
    if (added.current || !valid) return;
    const taken = [...(set ?? []), ...pending].some(
      (each) => each.name === name,
    );
    if (taken) {
      Alert.alert("Name Taken", `There's already a ${customEmojiText(name)}.`);
      return;
    }
    added.current = true;
    addEmoji(image, name);
    router.dismiss();
  }

  return (
    <>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={sheetIcons.done}
          accessibilityLabel="Add Emoji"
          variant="prominent"
          disabled={!valid}
          onPress={add}
        />
      </Stack.Toolbar>
      <NativeHost style={{ flex: 1 }}>
        <FieldGroup>
          <FieldGroup.Section>
            <ListItem
              leading={
                <Image
                  source={{ uri: image.uri }}
                  contentFit="contain"
                  style={{ height: PREVIEW, width: PREVIEW }}
                />
              }
            >
              <Text>{customEmojiText(valid ? name : "name")}</Text>
            </ListItem>
          </FieldGroup.Section>
          <FieldGroup.Section title="Name">
            <TextInput
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              defaultValue={typed}
              maxLength={32}
              placeholder="party_parrot"
              onChangeText={setTyped}
              onSubmitEditing={add}
            />
          </FieldGroup.Section>
        </FieldGroup>
      </NativeHost>
    </>
  );
}

export default function NewEmojiScreen() {
  const { account, mimeType, name, size, spaceId, uri } =
    useLocalSearchParams<{
      account?: string;
      mimeType: string;
      name: string;
      size: string;
      spaceId?: string;
      uri: string;
    }>();
  return (
    <AccountScope address={account}>
      <NewEmoji
        image={{ mimeType, name, size: Number(size), uri }}
        spaceId={spaceId}
      />
    </AccountScope>
  );
}
