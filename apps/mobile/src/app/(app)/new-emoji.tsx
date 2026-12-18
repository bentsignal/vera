import { useRef, useState } from "react";
import { Alert } from "react-native";
import { Image } from "expo-image";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import {
  CUSTOM_EMOJI_NAME,
  customEmojiText,
} from "@decentralized-convex/messages";
import { FieldGroup, Text } from "@expo/ui";
import { useCSSVariable } from "uniwind";

import type { EmojiImage } from "~/features/emoji-picker/add-custom-emoji";
import { ListItem } from "~/components/list-item";
import { NativeHost } from "~/components/native-host";
import { SymbolIcon } from "~/components/symbol-icon";
import { TextInput } from "~/components/text-input";
import { sheetIcons } from "~/features/compose/sheet";
import {
  cropEmoji,
  pickEmojiImage,
  useAddCustomEmoji,
} from "~/features/emoji-picker/add-custom-emoji";
import { nameProblem, typedName } from "~/features/emoji-picker/custom-emoji";
import {
  useCustomEmoji,
  usePendingEmoji,
} from "~/features/emoji-picker/use-custom-emoji";
import { AccountScope, useAccount } from "~/features/messaging/account";
import { cropsAfterPicking } from "~/features/messaging/crop-photo";

const PREVIEW = 40;

/**
 * The image to add, cropped, and a way to crop it again: from the picked
 * image on the crop screen, or where the picker crops (Android), by
 * picking again.
 */
function useCroppedImage(picked: { image: EmojiImage; original: EmojiImage }) {
  const [current, setCurrent] = useState(picked);
  async function recrop() {
    if (!cropsAfterPicking) {
      const next = await pickEmojiImage();
      if (next !== null) setCurrent(next);
      return;
    }
    const image = await cropEmoji(current.original);
    if (image !== undefined) setCurrent({ ...current, image });
  }
  return {
    image: current.image,
    recrop: () => {
      recrop().catch(() =>
        Alert.alert("Couldn't Crop Image", "Try another image."),
      );
    },
  };
}

/**
 * Names a picked image and adds it to your custom emoji, or a space's.
 * The sheet closes as it adds; the emoji shows at once.
 */
function NewEmoji({
  picked,
  spaceId,
}: {
  picked: { image: EmojiImage; original: EmojiImage };
  spaceId?: string;
}) {
  const router = useRouter();
  const { image, recrop } = useCroppedImage(picked);
  const { address } = useAccount();
  const set = useCustomEmoji(spaceId);
  const pending = usePendingEmoji(spaceId ?? address);
  const addEmoji = useAddCustomEmoji(spaceId);
  const [typed, setTyped] = useState("");
  const name = typedName(typed);
  const valid = CUSTOM_EMOJI_NAME.test(name);
  // A character that isn't allowed shows its problem as you type it. Too
  // short shows once you leave the field or press Return (which keeps the
  // field focused), then follows your typing until it's fixed.
  const [left, setLeft] = useState(false);
  const problem = nameProblem(name, { length: left });
  const destructive = useCSSVariable("--color-destructive");
  // The sheet closes as it adds; a second tap must not add another.
  const added = useRef(false);

  function add() {
    if (!valid) setLeft(true);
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
              trailing={
                <SymbolIcon
                  name={{ android: "crop", ios: "crop" }}
                  size={20}
                  tintColorClassName="accent-accent"
                />
              }
              onPress={recrop}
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
              onBlur={() => setLeft(true)}
              onChangeText={setTyped}
              onSubmitEditing={add}
            />
            {/* Always there, so the section never changes shape while you
                type: adding or removing the footer rebuilt the field, which
                dropped the keyboard and brought it back. */}
            <FieldGroup.SectionFooter>
              <Text
                textStyle={{
                  color:
                    typeof destructive === "string" ? destructive : undefined,
                }}
              >
                {problem ?? ""}
              </Text>
            </FieldGroup.SectionFooter>
          </FieldGroup.Section>
        </FieldGroup>
      </NativeHost>
    </>
  );
}

export default function NewEmojiScreen() {
  const { account, mimeType, name, original, size, spaceId, uri } =
    useLocalSearchParams<{
      account?: string;
      mimeType: string;
      name: string;
      /** The image as picked, to crop again from. */
      original: string;
      size: string;
      spaceId?: string;
      uri: string;
    }>();
  const image = { mimeType, name, size: Number(size), uri };
  return (
    <AccountScope address={account}>
      <NewEmoji
        picked={{ image, original: { ...image, uri: original } }}
        spaceId={spaceId}
      />
    </AccountScope>
  );
}
