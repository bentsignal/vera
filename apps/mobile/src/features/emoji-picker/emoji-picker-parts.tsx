import { Pressable, Text, TextInput, View } from "react-native";
import { withUniwind } from "uniwind";

import type {
  Picked,
  PickerItem,
  PickerSection,
  SkinTone,
} from "./emoji-catalog";
import type { Line } from "./emoji-lines";
import { Emoji } from "~/components/emoji";
import { SymbolIcon } from "~/components/symbol-icon";
import { cn } from "~/lib/cn";
import { emojiToken } from "./custom-emoji";
import { SKIN_TONES } from "./emoji-catalog";
import { barOf, CELL, HEADER_HEIGHT, PADDING } from "./emoji-lines";
import { ReactionEmoji } from "./reaction-emoji";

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
      <ReactionEmoji token={emojiToken(item.picked)} size={EMOJI_SIZE} />
    </Pressable>
  );
}

/** The cell at the end of a set of custom emoji that adds one to it. */
function AddCell({ onAdd }: { onAdd: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add Emoji"
      onPress={onAdd}
      className="items-center justify-center"
      style={({ pressed }) => ({
        height: CELL,
        opacity: pressed ? 0.6 : 1,
        width: CELL,
      })}
    >
      <View
        className="bg-fill items-center justify-center rounded-full"
        style={{ height: HIGHLIGHT - 4, width: HIGHLIGHT - 4 }}
      >
        <SymbolIcon
          name={{ android: "add", ios: "plus" }}
          size={18}
          tintColorClassName="accent-muted"
        />
      </View>
    </Pressable>
  );
}

/** One line of the grid: a section's title, or a row of emoji. */
export function GridLine({
  line,
  inset,
  chosen,
  onPick,
  onAdd,
}: {
  line: Line;
  /** The space beside the rows (see `gridOf`). */
  inset: number;
  chosen: ReadonlySet<string>;
  onPick: (picked: Picked) => void;
  /** Adds a custom emoji to the line's section; no add cell without it. */
  onAdd?: (section: string) => void;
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
          chosen={chosen.has(emojiToken(item.picked))}
          onPick={onPick}
        />
      ))}
      {line.adds && onAdd !== undefined && (
        <AddCell onAdd={() => onAdd(line.section)} />
      )}
    </View>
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

/** A section's icon in the bar. */
function SectionIcon({
  section,
  current,
}: {
  section: PickerSection;
  current: boolean;
}) {
  return (
    <SymbolIcon
      name={section.icon}
      size={17}
      tintColorClassName={current ? "accent-accent" : "accent-muted"}
    />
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
  const bar = barOf(sections, current);
  return (
    <View
      className="flex-row items-center justify-between"
      style={{ height: BAR_HEIGHT, paddingHorizontal: PADDING, paddingTop: 10 }}
    >
      {bar.buttons.map((section) => (
        <Pressable
          key={section.key}
          accessibilityRole="tab"
          accessibilityLabel={section.group ?? section.title}
          accessibilityState={{ selected: section.key === bar.current }}
          onPress={() => onPick(section.key)}
          className={cn(
            "h-8 w-8 items-center justify-center rounded-full",
            section.key === bar.current && "bg-accent/15",
          )}
        >
          <SectionIcon
            section={section}
            current={section.key === bar.current}
          />
        </Pressable>
      ))}
    </View>
  );
}
