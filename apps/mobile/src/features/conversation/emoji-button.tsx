import { View } from "react-native";

import { GesturePressable } from "~/components/gesture-pressable";
import { SymbolIcon } from "~/components/symbol-icon";
import { EMOJI_EDGE, SEND } from "./field-text";

/**
 * The face in the message field that opens the emoji sheet, at the
 * field's left end, where it stays whatever the field holds.
 */
export function EmojiButton({
  shown,
  control,
  onPress,
}: {
  /** Left out where messages can't use custom emoji. */
  shown: boolean;
  /** The composer's controls' height, to center it on the last line. */
  control: number;
  onPress: () => void;
}) {
  if (!shown) return null;
  return (
    <View
      style={{
        bottom: (control - SEND) / 2,
        left: EMOJI_EDGE,
        position: "absolute",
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
        <SymbolIcon
          name={{ android: "add_reaction", ios: "face.smiling" }}
          size={21}
          tintColorClassName="accent-muted"
        />
      </GesturePressable>
    </View>
  );
}
