import { useRouter } from "expo-router";
import {
  MAX_ACCOUNT_EMOJI,
  MAX_SPACE_EMOJI,
} from "@decentralized-convex/messages";

import { useAccount } from "~/features/messaging/account";
import { pickEmojiImage, setFull } from "./add-custom-emoji";
import { useCustomEmoji, usePendingEmoji } from "./use-custom-emoji";

/**
 * Adds a custom emoji to yours, or to a space's (`spaceId`): pick an image,
 * crop it, then name it on the New Emoji sheet. A full set says so instead.
 */
export function useAddEmoji(spaceId?: string) {
  const router = useRouter();
  const { address } = useAccount();
  const emoji = useCustomEmoji(spaceId);
  const pending = usePendingEmoji(spaceId ?? address);
  const limit = spaceId === undefined ? MAX_ACCOUNT_EMOJI : MAX_SPACE_EMOJI;

  return async () => {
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
  };
}
