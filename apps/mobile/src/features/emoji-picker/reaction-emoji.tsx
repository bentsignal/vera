import { Image } from "expo-image";

import { Emoji } from "~/components/emoji";
import { customImage } from "./custom-emoji";

/** How much of an emoji's font size a custom emoji's image fills. */
const IMAGE_SHARE = 1.05;

/**
 * Any emoji someone reacts with, by its `emojiToken`: drawn as text, or a
 * custom emoji's image, about as big as the emoji beside it. The image
 * fades in rather than popping.
 */
export function ReactionEmoji({
  token,
  size,
}: {
  token: string;
  size: number;
}) {
  const url = customImage(token);
  if (url === undefined) return <Emoji emoji={token} size={size} />;
  const side = Math.round(size * IMAGE_SHARE);
  return (
    <Image
      source={{ uri: url }}
      contentFit="contain"
      transition={150}
      recyclingKey={url}
      style={{ height: side, width: side }}
    />
  );
}
