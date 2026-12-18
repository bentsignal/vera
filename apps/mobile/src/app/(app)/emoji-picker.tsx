import { useRef, useState } from "react";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import type { EmojiPickerRequest } from "~/features/emoji-picker/open-emoji-picker";
import { emojiToken } from "~/features/emoji-picker/custom-emoji";
import { EmojiPicker } from "~/features/emoji-picker/emoji-picker";
import { rememberEmoji } from "~/features/emoji-picker/emoji-store";
import { emojiPickerRequest } from "~/features/emoji-picker/open-emoji-picker";
import { useQuickReactions } from "~/features/emoji-picker/quick-reactions";
import { useAddEmojiTo } from "~/features/emoji-picker/use-add-emoji";
import { AccountScope, useAccount } from "~/features/messaging/account";
import { selectionTick } from "~/lib/native-extras";

function Picker({ request }: { request: EmojiPickerRequest }) {
  const router = useRouter();
  const { address } = useAccount();
  const quick = useQuickReactions(address);
  const add = useAddEmojiTo();
  const picked = useRef(false);
  return (
    <EmojiPicker
      chosen={request.chosen}
      space={request.space}
      quick={quick}
      onAdd={(spaceId, count) => void add(spaceId, count)}
      onPick={(choice) => {
        // A second tap while the sheet closes would toggle it straight back.
        if (picked.current) return;
        picked.current = true;
        selectionTick();
        if (!request.chosen.includes(emojiToken(choice))) rememberEmoji(choice);
        request.onPick(choice);
        router.back();
      }}
    />
  );
}

/**
 * Every emoji, to react with, opened from the button at the end of the
 * quick reactions (see `useOpenEmojiPicker`), where you can also edit them.
 */
export default function EmojiPickerScreen() {
  const { account } = useLocalSearchParams<{ account?: string }>();
  const [request] = useState(emojiPickerRequest);
  // Nothing to pick for, as after a reload with the sheet open.
  if (request === undefined) return <Redirect href="/" />;
  return (
    <AccountScope address={account}>
      <Picker request={request} />
    </AccountScope>
  );
}
