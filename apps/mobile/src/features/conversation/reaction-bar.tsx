import type { SharedValue } from "react-native-reanimated";
import { FlatList, Pressable, useWindowDimensions, View } from "react-native";
import Animated from "react-native-reanimated";

import type { MenuTarget } from "./glass-message-menu";
import { FadingEdges, useFadingEdgeLength } from "~/components/fading-edges";
import { GlassSurface } from "~/components/glass-surface";
import { SymbolIcon } from "~/components/symbol-icon";
import { emojiLabel } from "~/features/emoji-picker/custom-emoji";
import { ReactionEmoji } from "~/features/emoji-picker/reaction-emoji";
import { usePopStyle } from "./glass-menu-parts";
import { targetReactions } from "./menu-actions";
import {
  BAR_HEIGHT,
  BAR_PADDING,
  barWidth,
  BAR_CELL as CELL,
} from "./reaction-bar-layout";

/** Your reaction's highlight, inset so two side by side never touch. */
const HIGHLIGHT = CELL - 6;
/** How far the row fades out at an edge with more to scroll to. */
const FADE = 32;

/**
 * One quick reaction. Yours sit on a tinted circle, as in Messages; who
 * reacted with what is in the panel under the message (double tap) and
 * the sheet.
 */
function EmojiButton({
  emoji,
  mine,
  onPress,
}: {
  emoji: string;
  mine: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`React ${emojiLabel(emoji)}`}
      accessibilityState={{ selected: mine }}
      onPress={onPress}
      className="items-center justify-center"
      style={({ pressed }) => ({
        height: CELL,
        transform: [{ scale: pressed ? 1.2 : 1 }],
        width: CELL,
      })}
    >
      {mine && (
        <View
          className="bg-accent/25 absolute rounded-full"
          style={{ height: HIGHLIGHT, width: HIGHLIGHT }}
        />
      )}
      <ReactionEmoji token={emoji} size={27} />
    </Pressable>
  );
}

/** The last button in the bar, which opens every emoji. */
function MoreButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="More reactions"
      onPress={onPress}
      className="items-center justify-center"
      style={({ pressed }) => ({
        height: CELL,
        transform: [{ scale: pressed ? 1.2 : 1 }],
        width: CELL,
      })}
    >
      <View
        className="bg-fill items-center justify-center rounded-full"
        style={{ height: HIGHLIGHT, width: HIGHLIGHT }}
      >
        <SymbolIcon
          name={{ android: "add_reaction", ios: "face.smiling" }}
          size={21}
          tintColorClassName="accent-muted"
        />
      </View>
    </Pressable>
  );
}

/**
 * Your quick reactions over the held message, scrolling sideways when
 * there are more than fit, then the button for every emoji, which stays.
 */
export function ReactionBar({
  target,
  quick,
  progress,
  closing,
  position,
  onPick,
  onMore,
}: {
  target: MenuTarget;
  /** Your quick reactions, in your order (`emojiToken`s). */
  quick: readonly string[];
  progress: SharedValue<number>;
  /** The menu is playing back into place. */
  closing: boolean;
  position: { left: number; top: number };
  onPick: (emoji: string) => void;
  /** Opens every emoji, to react with any of them. */
  onMore: () => void;
}) {
  const { content, frame } = usePopStyle(progress, "top", target.align);
  const screen = useWindowDimensions();
  const reactions = targetReactions(target);
  const fades = useFadingEdgeLength({
    end: FADE,
    horizontal: true,
    start: FADE,
  });
  return (
    <Animated.View
      className="absolute"
      style={[
        {
          ...position,
          height: BAR_HEIGHT,
          width: barWidth(screen.width, quick.length),
        },
        frame,
      ]}
    >
      <GlassSurface
        isInteractive
        materialize
        shown={!closing}
        className="flex-1 overflow-hidden rounded-full"
        androidClassName="bg-background-elevated"
      >
        <Animated.View
          className="flex-1 flex-row items-center"
          style={[{ paddingRight: BAR_PADDING }, content]}
        >
          <FadingEdges horizontal start={FADE} end={FADE} style={{ flex: 1 }}>
            <FlatList
              horizontal
              data={quick}
              keyExtractor={(emoji) => emoji}
              showsHorizontalScrollIndicator={false}
              {...fades}
              className="flex-1"
              contentContainerClassName="items-center"
              contentContainerStyle={{ paddingLeft: BAR_PADDING }}
              renderItem={({ item: emoji }) => (
                <EmojiButton
                  emoji={emoji}
                  mine={reactions.some(
                    (item) => item.emoji === emoji && item.mine,
                  )}
                  onPress={() => onPick(emoji)}
                />
              )}
            />
          </FadingEdges>
          <MoreButton onPress={onMore} />
        </Animated.View>
      </GlassSurface>
    </Animated.View>
  );
}
