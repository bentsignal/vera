import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";

import { GesturePressable } from "~/components/gesture-pressable";
import { SymbolIcon } from "~/components/symbol-icon";
import { SEND } from "./field-text";

/** How far right of the field's edge it sits, and the send button's gap. */
const EDGE = 4;

/**
 * The face in the message field that opens the emoji sheet, at the
 * field's right end, moving left to make room while the send button
 * shows.
 */
export function EmojiButton({
  shown,
  control,
  beside,
  onPress,
}: {
  /** Left out where messages can't use custom emoji. */
  shown: boolean;
  /** The composer's controls' height, to center it. */
  control: number;
  /** The send button shows, to its right. */
  beside: boolean;
  onPress: () => void;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: withTiming(beside ? -(SEND + EDGE) : 0, { duration: 140 }),
      },
    ],
  }));
  if (!shown) return null;
  return (
    <Animated.View
      style={[
        { bottom: (control - SEND) / 2, position: "absolute", right: EDGE },
        style,
      ]}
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
    </Animated.View>
  );
}

/** The field's style, padded for the emoji button too when it shows. */
export function withEmojiButton<Style extends object>(
  style: Style,
  shown: boolean,
) {
  return shown ? { ...style, paddingRight: SEND * 2 + EDGE + 12 } : style;
}
