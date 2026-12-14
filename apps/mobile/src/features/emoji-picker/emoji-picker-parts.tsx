import { Pressable, Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { withUniwind } from "uniwind";

import type {
  Picked,
  PickerItem,
  PickerSection,
  SkinTone,
} from "./emoji-catalog";
import type { Line } from "./emoji-lines";
import type { ScrollEdges } from "~/lib/edge-fade";
import { Emoji } from "~/components/emoji";
import { SymbolIcon } from "~/components/symbol-icon";
import { cn } from "~/lib/cn";
import { useEdgeFade } from "~/lib/edge-fade";
import { SKIN_TONES } from "./emoji-catalog";
import { CELL, HEADER_HEIGHT, heightOf, PADDING } from "./emoji-lines";

const StyledTextInput = withUniwind(TextInput);

const EMOJI_SIZE = 32;
/** A picked emoji's highlight, inset so two side by side never touch. */
const HIGHLIGHT = CELL - 6;
/** The hand the skin tone button and choices show, in each tone. */
const HANDS = ["✋", "✋🏻", "✋🏼", "✋🏽", "✋🏾", "✋🏿"];
/**
 * The skin tones and the section bar, which take turns under the search
 * field: the same height, so the list doesn't move, with more room above
 * than below, where the list's first title adds its own.
 */
const BAR_HEIGHT = 50;

function Cell({
  item,
  chosen,
  onPick,
}: {
  item: PickerItem;
  chosen: boolean;
  onPick: (picked: Picked) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: chosen }}
      onPress={() => onPick(item.picked)}
      className="items-center justify-center"
      style={({ pressed }) => ({
        height: CELL,
        transform: [{ scale: pressed ? 1.2 : 1 }],
        width: CELL,
      })}
    >
      {chosen && (
        <View
          className="bg-accent/25 absolute rounded-full"
          style={{ height: HIGHLIGHT, width: HIGHLIGHT }}
        />
      )}
      <Emoji emoji={item.picked.emoji} size={EMOJI_SIZE} />
    </Pressable>
  );
}

/** One line of the grid: a section's title, or a row of emoji. */
function GridLine({
  line,
  inset,
  chosen,
  onPick,
}: {
  line: Line;
  /** The space beside the rows (see `gridOf`). */
  inset: number;
  chosen: ReadonlySet<string>;
  onPick: (picked: Picked) => void;
}) {
  if (line.kind === "header") {
    return (
      <Text
        accessibilityRole="header"
        className="text-footnote text-muted font-semibold"
        style={{
          height: HEADER_HEIGHT,
          paddingHorizontal: inset + 4,
          paddingTop: 12,
        }}
      >
        {line.title}
      </Text>
    );
  }
  return (
    <View
      className="flex-row"
      style={{ height: CELL, paddingHorizontal: inset }}
    >
      {line.items.map((item) => (
        <Cell
          key={item.key}
          item={item}
          chosen={chosen.has(item.picked.emoji)}
          onPick={onPick}
        />
      ))}
    </View>
  );
}

/**
 * A line of the grid that fades out as it scrolls up under the bar above
 * the list, rather than being cut off there.
 */
export function FadingLine({
  edges,
  offset,
  ...line
}: Parameters<typeof GridLine>[0] & {
  edges: ScrollEdges;
  /** Where the line starts in the list. */
  offset: number;
}) {
  const fade = useEdgeFade(edges, {
    end: false,
    fade: CELL * 1.5,
    length: heightOf(line.line),
    start: offset,
  });
  return (
    <Animated.View style={fade}>
      <GridLine {...line} />
    </Animated.View>
  );
}

export function SearchField({
  onChangeText,
  tone,
  toneOpen,
  onToggleTones,
  onEdit,
}: {
  onChangeText: (text: string) => void;
  tone: SkinTone;
  toneOpen: boolean;
  onToggleTones: () => void;
  /** Edits your quick reactions; no button without it. */
  onEdit?: () => void;
}) {
  return (
    <View
      className="flex-row items-center gap-2"
      style={{ paddingHorizontal: PADDING }}
    >
      <View className="bg-fill h-10 flex-1 flex-row items-center gap-2 rounded-full px-3">
        <SymbolIcon
          name={{ android: "search", ios: "magnifyingglass" }}
          size={16}
          tintColorClassName="accent-muted"
        />
        <StyledTextInput
          placeholder="Search Emoji"
          accessibilityLabel="Search emoji"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          onChangeText={onChangeText}
          className="text-body text-foreground flex-1 py-0"
          placeholderTextColorClassName="accent-muted"
          cursorColorClassName="accent-accent"
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Skin tone"
        accessibilityState={{ expanded: toneOpen }}
        onPress={onToggleTones}
        className={cn(
          "h-10 w-10 items-center justify-center rounded-full",
          toneOpen ? "bg-accent/15" : "bg-fill",
        )}
      >
        <Emoji emoji={HANDS[tone] ?? "✋"} size={22} />
      </Pressable>
      {onEdit !== undefined && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit quick reactions"
          onPress={onEdit}
          className="bg-fill h-10 w-10 items-center justify-center rounded-full"
        >
          <SymbolIcon
            name={{ android: "edit", ios: "pencil" }}
            size={17}
            tintColorClassName="accent-foreground"
          />
        </Pressable>
      )}
    </View>
  );
}

/** The six skin tones, the chosen one highlighted. */
export function TonePicker({
  tone,
  onPick,
}: {
  tone: SkinTone;
  onPick: (tone: SkinTone) => void;
}) {
  return (
    <View
      className="flex-row items-center justify-around"
      style={{ height: BAR_HEIGHT, paddingHorizontal: PADDING, paddingTop: 10 }}
    >
      {SKIN_TONES.map((each) => (
        <Pressable
          key={each}
          accessibilityRole="button"
          accessibilityLabel={
            each === 0 ? "Default skin tone" : `Skin tone ${String(each)}`
          }
          accessibilityState={{ selected: each === tone }}
          onPress={() => onPick(each)}
          className={cn(
            "h-10 w-10 items-center justify-center rounded-full",
            each === tone && "bg-accent/25",
          )}
        >
          <Emoji emoji={HANDS[each] ?? "✋"} size={24} />
        </Pressable>
      ))}
    </View>
  );
}

/** A button per section that scrolls to it, the one in view highlighted. */
export function SectionBar({
  sections,
  current,
  onPick,
}: {
  sections: readonly PickerSection[];
  current: string | undefined;
  onPick: (key: string) => void;
}) {
  return (
    <View
      className="flex-row items-center justify-between"
      style={{ height: BAR_HEIGHT, paddingHorizontal: PADDING, paddingTop: 10 }}
    >
      {sections.map((section) => (
        <Pressable
          key={section.key}
          accessibilityRole="tab"
          accessibilityLabel={section.title}
          accessibilityState={{ selected: section.key === current }}
          onPress={() => onPick(section.key)}
          className={cn(
            "h-8 w-8 items-center justify-center rounded-full",
            section.key === current && "bg-accent/15",
          )}
        >
          <SymbolIcon
            name={section.icon}
            size={17}
            tintColorClassName={
              section.key === current ? "accent-accent" : "accent-muted"
            }
          />
        </Pressable>
      ))}
    </View>
  );
}
