import { useRouter } from "expo-router";
import {
  MAX_ACCOUNT_EMOJI,
  MAX_SPACE_EMOJI,
} from "@decentralized-convex/messages";

import { useAccount } from "~/features/messaging/account";
import { pickEmojiImage, setFull } from "./add-custom-emoji";
import { pendingFor, useCustomEmoji } from "./use-custom-emoji";

/**
 * Adds a custom emoji to yours, or to a space's (`spaceId`): pick an image,
 * crop it, then name it on the New Emoji sheet. A full set says so instead.
 */
export function useAddEmoji(spaceId?: string) {
  const emoji = useCustomEmoji(spaceId);
  const addTo = useAddEmojiTo();
  return () => addTo(spaceId, emoji?.length);
}

/**
 * `useAddEmoji` for whichever set is picked when it's called, as the emoji
 * picker's add cells are: yours, or a space's (`spaceId`), which has
 * `count` emoji (unknown while it loads).
 */
export function useAddEmojiTo() {
  const router = useRouter();
  const { address } = useAccount();

  return async (spaceId: string | undefined, count: number | undefined) => {
    const limit = spaceId === undefined ? MAX_ACCOUNT_EMOJI : MAX_SPACE_EMOJI;
    const waiting = pendingFor(spaceId ?? address).length;
    if (count !== undefined && count + waiting >= limit) {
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
