import { useRef, useState } from "react";
import { Redirect, useRouter } from "expo-router";

import { EmojiPicker } from "~/features/emoji-picker/emoji-picker";
import { rememberEmoji } from "~/features/emoji-picker/emoji-store";
import { emojiPickerRequest } from "~/features/emoji-picker/open-emoji-picker";
import { selectionTick } from "~/lib/native-extras";

/**
 * Every emoji, to react with, opened from the "+" at the end of the quick
 * reactions (see `useOpenEmojiPicker`).
 */
export default function EmojiPickerScreen() {
  const router = useRouter();
  const [request] = useState(emojiPickerRequest);
  const picked = useRef(false);
  // Nothing to pick for, as after a reload with the sheet open.
  if (request === undefined) return <Redirect href="/" />;
  return (
    <EmojiPicker
      chosen={request.chosen}
      onPick={(choice) => {
        // A second tap while the sheet closes would toggle it straight back.
        if (picked.current) return;
        picked.current = true;
        selectionTick();
        if (!request.chosen.includes(choice.emoji)) rememberEmoji(choice);
        request.onPick(choice);
        router.back();
      }}
    />
  );
}
