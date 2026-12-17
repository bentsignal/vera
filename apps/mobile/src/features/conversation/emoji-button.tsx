import { View } from "react-native";

import { GesturePressable } from "~/components/gesture-pressable";
import { SymbolIcon } from "~/components/symbol-icon";
import { useEmojiGap } from "~/features/dev/emoji-gap";
import { CONTROL, SEND } from "./field-text";

const FACE = { android: "add_reaction", ios: "face.smiling" } as const;

/**
 * The face in the message field, just left of the send button, that opens
 * the emoji sheet. Laid over the field's right padding, which keeps room
 * for it (`useEmojiButtonRoom`).
 */
export function EmojiButton({
  shown,
  onPress,
}: {
  /** Left out where messages can't use custom emoji. */
  shown: boolean;
  onPress: () => void;
}) {
  const gap = useEmojiGap();
  if (!shown) return null;
  return (
    <View
      collapsable={false}
      style={{
        bottom: (CONTROL - SEND) / 2,
        position: "absolute",
        // The send button's right inset (4), its width, then the gap.
        right: 4 + SEND + gap,
      }}
    >
      <GesturePressable
        accessibilityRole="button"
        accessibilityLabel="Emoji"
        onPress={onPress}
        className="items-center justify-center rounded-full"
        pressedClassName="opacity-60"
        style={{ height: SEND, width: SEND }}
      >
        <SymbolIcon name={FACE} size={21} tintColorClassName="accent-muted" />
      </GesturePressable>
    </View>
  );
}
