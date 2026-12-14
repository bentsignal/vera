import type { SymbolViewProps } from "expo-symbols";
import type { SharedValue } from "react-native-reanimated";
import {
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";

import type { MenuTarget, TargetAlign } from "./glass-message-menu";
import { Emoji } from "~/components/emoji";
import { GlassSurface } from "~/components/glass-surface";
import { SymbolIcon } from "~/components/symbol-icon";
import { QUICK_REACTIONS } from "~/features/messaging/reactions";
import { cn } from "~/lib/cn";
import { targetReactions } from "./menu-actions";
import { EDGE } from "./menu-layout";
import { TITLE_LINE_HEIGHT, TITLE_LINES } from "./menu-title";

const EMOJI = 44;
const BAR_PADDING = 5;
/** The quick reactions, then the button for every emoji. */
const BAR_CELLS = QUICK_REACTIONS.length + 1;
export const BAR_HEIGHT = EMOJI + BAR_PADDING * 2;

/** How wide each of the bar's buttons is: `EMOJI`, or less to fit. */
function barCell(screenWidth: number) {
  return Math.min(
    EMOJI,
    Math.floor((screenWidth - EDGE * 2 - BAR_PADDING * 2) / BAR_CELLS),
  );
}

/** The reaction bar's width on a screen this wide. */
export function barWidth(screenWidth: number) {
  return barCell(screenWidth) * BAR_CELLS + BAR_PADDING * 2;
}
const ROW_HEIGHT = 46;
/** The action menu's height for `rows` actions, inside its padding. */
export function menuHeight(rows: number) {
  return rows === 0 ? 0 : rows * ROW_HEIGHT + 12;
}
export const MENU_WIDTH = 230;

/**
 * Glass can't fade with its parent (see `GlassSurface`), so on iOS only
 * what's inside the glass fades, and the glass materializes on its own.
 */
const FADE_CONTENT = Platform.OS === "ios";

/**
 * Pops out of the message's corner, then settles: `frame` grows the whole
 * surface, and `content` goes on what's inside it.
 */
function usePopStyle(
  progress: SharedValue<number>,
  from: "bottom" | "top",
  align: TargetAlign,
) {
  const frame = useAnimatedStyle(() => ({
    opacity: FADE_CONTENT
      ? 1
      : interpolate(progress.value, [0, 0.45], [0, 1], "clamp"),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.35, 1]) }],
    transformOrigin: `${align === "end" ? "right" : "left"} ${from === "top" ? "bottom" : "top"}`,
  }));
  const content = useAnimatedStyle(() => ({
    opacity: FADE_CONTENT
      ? interpolate(progress.value, [0, 0.45], [0, 1], "clamp")
      : 1,
  }));
  return { content, frame };
}

/** Your reaction's highlight, inset so two side by side never touch. */
function highlightSize(cell: number) {
  return Math.min(EMOJI - 6, cell - 4);
}

/**
 * One quick reaction. Yours sit on a tinted circle, as in Messages; who
 * reacted with what is in the panel under the message (double tap) and
 * the sheet.
 */
function EmojiButton({
  emoji,
  mine,
  cell,
  onPress,
}: {
  emoji: string;
  mine: boolean;
  /** Its width (see `barCell`). */
  cell: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`React ${emoji}`}
      accessibilityState={{ selected: mine }}
      onPress={onPress}
      className="items-center justify-center"
      style={({ pressed }) => ({
        height: EMOJI,
        transform: [{ scale: pressed ? 1.2 : 1 }],
        width: cell,
      })}
    >
      {mine && (
        <View
          className="bg-accent/25 absolute rounded-full"
          style={{ height: highlightSize(cell), width: highlightSize(cell) }}
        />
      )}
      <Emoji emoji={emoji} size={Math.min(27, Math.round(cell * 0.7))} />
    </Pressable>
  );
}

/** The last button in the bar, which opens every emoji. */
function MoreButton({ cell, onPress }: { cell: number; onPress: () => void }) {
  const size = highlightSize(cell);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="More reactions"
      onPress={onPress}
      className="items-center justify-center"
      style={({ pressed }) => ({
        height: EMOJI,
        transform: [{ scale: pressed ? 1.2 : 1 }],
        width: cell,
      })}
    >
      <View
        className="bg-fill items-center justify-center rounded-full"
        style={{ height: size, width: size }}
      >
        <SymbolIcon
          name={{ android: "add_reaction", ios: "face.smiling" }}
          size={Math.round(size * 0.55)}
          tintColorClassName="accent-muted"
        />
      </View>
    </Pressable>
  );
}

export function ReactionBar({
  target,
  progress,
  closing,
  position,
  onPick,
  onMore,
}: {
  target: MenuTarget;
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
  const cell = barCell(screen.width);
  return (
    <Animated.View
      className="absolute"
      style={[
        { ...position, height: BAR_HEIGHT, width: barWidth(screen.width) },
        frame,
      ]}
    >
      <GlassSurface
        isInteractive
        materialize
        shown={!closing}
        className="flex-1 rounded-full"
        androidClassName="bg-background-elevated"
      >
        <Animated.View
          className="flex-1 flex-row items-center"
          style={[{ paddingHorizontal: BAR_PADDING }, content]}
        >
          {QUICK_REACTIONS.map((emoji) => {
            const reaction = targetReactions(target).find(
              (item) => item.emoji === emoji,
            );
            return (
              <EmojiButton
                key={emoji}
                emoji={emoji}
                mine={reaction?.mine ?? false}
                cell={cell}
                onPress={() => onPick(emoji)}
              />
            );
          })}
          <MoreButton cell={cell} onPress={onMore} />
        </Animated.View>
      </GlassSurface>
    </Animated.View>
  );
}

/** One row in the action menu under a lifted message. */
export interface MenuAction {
  readonly label: string;
  readonly icon: SymbolViewProps["name"];
  readonly onPress: () => void;
  /** It deletes something: in red. */
  readonly destructive?: boolean;
}

export function ActionMenu({
  progress,
  closing,
  align,
  position,
  title,
  actions,
}: {
  progress: SharedValue<number>;
  /** The menu is playing back into place. */
  closing: boolean;
  align: TargetAlign;
  position: { left: number; top: number };
  /** Shown above the actions in full, such as the link they're about. */
  title?: string;
  actions: readonly MenuAction[];
}) {
  const { content, frame } = usePopStyle(progress, "bottom", align);
  return (
    <Animated.View
      className="absolute"
      style={[{ ...position, width: MENU_WIDTH }, frame]}
    >
      <GlassSurface
        materialize
        shown={!closing}
        className="overflow-hidden rounded-[24px] py-1.5"
        androidClassName="bg-background-elevated"
      >
        <Animated.View style={content}>
          {title !== undefined && (
            <View className="border-separator border-b-hairline mx-1.5 mb-1 px-3.5 pt-1.5 pb-2.5">
              <Text
                numberOfLines={TITLE_LINES}
                className="text-footnote text-muted"
                style={{ lineHeight: TITLE_LINE_HEIGHT }}
              >
                {title}
              </Text>
            </View>
          )}
          {actions.map((action) => (
            <Pressable
              key={action.label}
              accessibilityRole="button"
              onPress={action.onPress}
              className="active:bg-fill mx-1.5 flex-row items-center justify-between rounded-[18px] px-3.5"
              style={{ height: ROW_HEIGHT }}
            >
              <Text
                className={cn(
                  "text-body",
                  action.destructive === true
                    ? "text-destructive"
                    : "text-foreground",
                )}
              >
                {action.label}
              </Text>
              <SymbolIcon
                name={action.icon}
                size={17}
                tintColorClassName={
                  action.destructive === true
                    ? "accent-destructive"
                    : "accent-foreground"
                }
              />
            </Pressable>
          ))}
        </Animated.View>
      </GlassSurface>
    </Animated.View>
  );
}
