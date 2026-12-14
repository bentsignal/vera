import type { SharedValue } from "react-native-reanimated";
import { Pressable, useWindowDimensions, View } from "react-native";
import Animated from "react-native-reanimated";

import type { MenuTarget } from "./glass-message-menu";
import type { ScrollEdges } from "~/lib/edge-fade";
import { Emoji } from "~/components/emoji";
import { GlassSurface } from "~/components/glass-surface";
import { SymbolIcon } from "~/components/symbol-icon";
import { useEdgeFade, useScrollEdges } from "~/lib/edge-fade";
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

/**
 * One quick reaction. Yours sit on a tinted circle, as in Messages; who
 * reacted with what is in the panel under the message (double tap) and
 * the sheet.
 */
function EmojiButton({
  emoji,
  index,
  edges,
  mine,
  onPress,
}: {
  emoji: string;
  /** Its place in the row, for fading it out at the row's edges. */
  index: number;
  edges: ScrollEdges;
  mine: boolean;
  onPress: () => void;
}) {
  const fade = useEdgeFade(edges, {
    fade: CELL * 2,
    length: CELL,
    start: BAR_PADDING + index * CELL,
  });
  return (
    <Animated.View style={fade}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`React ${emoji}`}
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
        <Emoji emoji={emoji} size={27} />
      </Pressable>
    </Animated.View>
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
  /** Your quick reactions, in your order. */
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
  // Emoji fade out at the row's edges where there are more to scroll to.
  const { edges, props: scroll } = useScrollEdges(true);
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
          <Animated.FlatList
            {...scroll}
            horizontal
            data={quick}
            keyExtractor={(emoji) => emoji}
            showsHorizontalScrollIndicator={false}
            className="flex-1"
            contentContainerClassName="items-center"
            contentContainerStyle={{ paddingLeft: BAR_PADDING }}
            renderItem={({ item: emoji, index }) => (
              <EmojiButton
                emoji={emoji}
                index={index}
                edges={edges}
                mine={reactions.some(
                  (item) => item.emoji === emoji && item.mine,
                )}
                onPress={() => onPick(emoji)}
              />
            )}
          />
          <MoreButton onPress={onMore} />
        </Animated.View>
      </GlassSurface>
    </Animated.View>
  );
}
