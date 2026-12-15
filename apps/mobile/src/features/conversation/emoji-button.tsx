import { View } from "react-native";

import type { EmojiPlace } from "~/features/dev/emoji-button-place";
import { GesturePressable } from "~/components/gesture-pressable";
import { GlassSurface } from "~/components/glass-surface";
import { SymbolIcon } from "~/components/symbol-icon";
import { CONTROL, EMOJI_EDGE, SEND } from "./field-text";

const FACE = { android: "add_reaction", ios: "face.smiling" } as const;

/** Where it sits in the field for each place, centered on a line. */
function insideAt(place: EmojiPlace) {
  const edge = (CONTROL - SEND) / 2;
  if (place === "left") return { bottom: edge, left: EMOJI_EDGE };
  if (place === "leftTop") return { left: EMOJI_EDGE, top: edge };
  if (place === "right") return { bottom: edge, right: SEND + 6 };
  if (place === "swap") return { bottom: edge, right: 4 };
  return undefined;
}

/**
 * The face in the message field that opens the emoji sheet, where `place`
 * puts it in the field. Laid out over the field's text, which keeps room
 * for it (`withEmojiButton`).
 */
export function EmojiButton({
  place,
  sending,
  onPress,
}: {
  /** Left out where messages can't use custom emoji. */
  place: EmojiPlace | undefined;
  /** There's something to send, which takes its place in `swap`. */
  sending: boolean;
  onPress: () => void;
}) {
  const at = place === undefined ? undefined : insideAt(place);
  if (at === undefined || (place === "swap" && sending)) return null;
  return (
    <View style={{ ...at, position: "absolute" }}>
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

/** The emoji button as its own glass button beside the field, on `side`. */
export function OutsideEmojiButton({
  place,
  side,
  onPress,
}: {
  place: EmojiPlace | undefined;
  side: "left" | "right";
  onPress: () => void;
}) {
  if (place !== (side === "left" ? "outsideLeft" : "outsideRight")) {
    return null;
  }
  return (
    <GesturePressable
      accessibilityRole="button"
      accessibilityLabel="Emoji"
      onPress={onPress}
      className="items-center justify-center rounded-full"
      pressedClassName="opacity-60"
      style={{ height: CONTROL, width: CONTROL }}
    >
      <GlassSurface
        isInteractive
        className="absolute inset-0 rounded-full"
        style={{ height: CONTROL, width: CONTROL }}
      />
      <SymbolIcon
        name={FACE}
        size={21}
        tintColorClassName="accent-foreground"
      />
    </GesturePressable>
  );
}
