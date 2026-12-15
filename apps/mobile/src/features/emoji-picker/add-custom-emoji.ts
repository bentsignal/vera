import { Alert } from "react-native";
import * as Crypto from "expo-crypto";
import * as ImagePicker from "expo-image-picker";
import { customEmojiId } from "@decentralized-convex/messages";
import { api } from "@vera/backend/api";
import { emojiContentType, MAX_EMOJI_BYTES } from "@vera/backend/upload-limits";

import type { AccountSession } from "~/features/session/account-session";
import { useAccount } from "~/features/messaging/account";
import { cropsInPicker, cropSquare } from "~/features/messaging/crop-photo";
import { shrinkEmoji } from "~/features/messaging/media-tools";
import { attachmentError } from "~/features/messaging/upload-errors";
import { sendUpload } from "~/features/messaging/upload-transports";
import {
  addPending,
  dropPending,
  useCustomEmojiActions,
} from "./use-custom-emoji";

// Adding a custom emoji: pick an image and crop it square, make it small (a 128 pixel PNG),
// upload it to your home PDS's storage, and add it to the set. The sheet
// closes as soon as it's named; the emoji shows from the device while it
// uploads.

/** An image picked for a custom emoji. */
export interface EmojiImage {
  readonly mimeType: string;
  readonly name: string;
  readonly size: number;
  readonly uri: string;
}

/** Why an image can't be a custom emoji, in words for the person. */
class EmojiImageError extends Error {}

/**
 * `image` cropped square on the crop screen, as a PNG; `image` itself
 * where there's no crop screen (Android crops in the picker); undefined
 * when cancelled.
 */
export async function cropEmoji(image: EmojiImage) {
  const result = await cropSquare(image.uri, {
    format: "png",
    shape: "rectangle",
  });
  if (result === null) return image;
  if (result === undefined) return undefined;
  return {
    mimeType: result.mimeType,
    name: image.name,
    size: result.size,
    uri: result.path,
  } satisfies EmojiImage;
}

/**
 * Picks an image from the library and crops it square: the cropped image,
 * and the one picked to crop it again from. Null when cancelled.
 */
export async function pickEmojiImage() {
  const result = await ImagePicker.launchImageLibraryAsync({
    allowsEditing: cropsInPicker("library"),
    aspect: [1, 1],
    mediaTypes: ["images"],
    // The library's own file: shrinking makes it small anyway.
    preferredAssetRepresentationMode:
      ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    quality: 1,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (asset === undefined) return null;
  const original = {
    mimeType: asset.mimeType ?? "image/jpeg",
    name: asset.fileName ?? "emoji",
    size: asset.fileSize ?? 0,
    uri: asset.uri,
  } satisfies EmojiImage;
  const image = await cropEmoji(original);
  return image === undefined ? null : { image, original };
}

/**
 * The image to upload: a small PNG, or in a build that can't make one,
 * the image as picked if it's small enough.
 */
async function fitEmoji(image: EmojiImage) {
  const shrunk = await shrinkEmoji(image.uri).catch(() => {
    throw new EmojiImageError("That image couldn't be read.");
  });
  if (shrunk !== null) {
    return {
      mimeType: "image/png",
      name: "emoji.png",
      size: shrunk.size,
      uri: shrunk.uri,
    };
  }
  if (!emojiContentType(image.mimeType) || image.size > MAX_EMOJI_BYTES) {
    throw new EmojiImageError(
      "Pick a PNG, GIF, or JPEG under 256 KB, or update Vera to use any image.",
    );
  }
  return image;
}

/** Uploads a custom emoji's image to your home PDS, returning its address. */
async function uploadEmoji(session: AccountSession, image: EmojiImage) {
  const [file, convex] = await Promise.all([fitEmoji(image), session.convex()]);
  const target = await convex
    .action(api.files.createUpload, {
      kind: "image",
      mimeType: file.mimeType,
      name: file.name,
      purpose: "emoji",
      size: file.size,
    })
    .catch((error: unknown) => {
      throw attachmentError(error);
    });
  return sendUpload(convex, { file, kind: "image", target });
}

/** Says a set is full. */
export function setFull(limit: number) {
  Alert.alert(
    "No Room for More Emoji",
    `There's room for ${String(limit)}. Remove one to add another.`,
  );
}

function failed(error: unknown) {
  Alert.alert(
    "Couldn't Add Emoji",
    error instanceof EmojiImageError ? error.message : "Try again in a moment.",
  );
}

/**
 * Adds a named image to your custom emoji, or with `spaceId`, to a
 * space's. It shows at once, from the device while it uploads; a failure
 * takes it back out with an alert.
 */
export function useAddCustomEmoji(spaceId?: string) {
  const { address, session } = useAccount();
  const { add } = useCustomEmojiActions(spaceId);
  return (image: EmojiImage, name: string) => {
    const owner = spaceId ?? address;
    const id = customEmojiId(owner, Crypto.randomUUID());
    addPending({ id, localUri: image.uri, name, owner });
    uploadEmoji(session, image)
      .then((url) => {
        // The added emoji shows from here (`add`'s optimistic update).
        add.mutate(
          { id, name, url, ...(spaceId === undefined ? {} : { spaceId }) },
          { onError: failed },
        );
      })
      .catch(failed)
      .finally(() => dropPending(id));
  };
}
