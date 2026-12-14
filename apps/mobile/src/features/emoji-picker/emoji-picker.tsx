import { useState } from "react";
import { Platform, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import type { Picked, PickerSection, SkinTone } from "./emoji-catalog";
import type { useQuickReactions } from "./quick-reactions";
import type { ScrollEdges } from "~/lib/edge-fade";
import { useSearchText } from "~/features/search/use-search-query";
import { cn } from "~/lib/cn";
import { useScrollEdges } from "~/lib/edge-fade";
import { selectionTick } from "~/lib/native-extras";
import {
  emojiDataFrom,
  emojiVersionFor,
  searchEmoji,
  unicodeSections,
} from "./emoji-catalog";
import emojiData from "./emoji-data.json";
import { gridOf, lineLayout, linesOf } from "./emoji-lines";
import {
  FadingLine,
  SearchField,
  SectionBar,
  TonePicker,
} from "./emoji-picker-parts";
import { setSkinTone, useEmojiMemory } from "./emoji-store";
import { toggleQuick } from "./quick-reactions";
import { QuickRowEditing, useEditedQuick } from "./quick-row-editor";
import { recentSection } from "./recent-emoji";

type QuickReactions = ReturnType<typeof useQuickReactions>;
type EditedQuick = ReturnType<typeof useEditedQuick>;

const DATA = emojiDataFrom(emojiData);
const MAX_VERSION = emojiVersionFor(Platform.OS, Platform.Version);
const IS_ANDROID = Platform.OS === "android";

/**
 * About a screen of emoji either side, and none of the rest in the native
 * views: the sheet redraws every emoji it holds on each frame while it's
 * dragged.
 */
const WINDOW = {
  // A full-height sheet's worth, so a jump draws it all at once.
  initialNumToRender: 18,
  maxToRenderPerBatch: 8,
  removeClippedSubviews: true,
  windowSize: 3,
  keyboardDismissMode: "on-drag",
  keyboardShouldPersistTaps: "handled",
} as const;

const NO_RESULTS = (
  <Text className="text-body text-muted pt-10 text-center">No Emoji Found</Text>
);

/** A search's results, as one untitled section. */
function resultsSection(items: PickerSection["items"]) {
  return {
    icon: "magnifyingglass",
    items,
    key: "results",
    title: "",
  } satisfies PickerSection;
}

/**
 * The search field, and under it the skin tones or the section bar; while
 * editing your quick reactions, those first.
 */
function Top({
  onChangeText,
  tone,
  sections,
  current,
  onJump,
  quick,
  editing,
  onEditing,
  width,
}: {
  onChangeText: (text: string) => void;
  tone: SkinTone;
  /** The sections to jump between, or none while searching. */
  sections: readonly PickerSection[];
  current: string | undefined;
  onJump: (key: string) => void;
  quick: EditedQuick;
  editing: boolean;
  onEditing: (editing: boolean) => void;
  /** The picker's width. */
  width: number;
}) {
  const [toneOpen, setToneOpen] = useState(false);
  function pickTone(next: SkinTone) {
    selectionTick();
    setSkinTone(next);
    setToneOpen(false);
  }
  return (
    // Not flattened into the sheet, which lays out a header and its list
    // as two views (RNScreens' form sheet).
    <View collapsable={false} className={IS_ANDROID ? "pt-4" : "pt-5"}>
      {editing && (
        <QuickRowEditing
          quick={quick}
          width={width}
          onDone={() => onEditing(false)}
        />
      )}
      <SearchField
        onChangeText={onChangeText}
        tone={tone}
        toneOpen={toneOpen}
        onToggleTones={() => setToneOpen(!toneOpen)}
        onEdit={quick.editable && !editing ? () => onEditing(true) : undefined}
      />
      {toneOpen ? (
        <TonePicker tone={tone} onPick={pickTone} />
      ) : (
        sections.length > 0 && (
          <SectionBar sections={sections} current={current} onPick={onJump} />
        )
      )}
    </View>
  );
}

/**
 * Jumps to a section: a new list, drawn there in one go, since scrolling
 * the old one shows nothing for a moment while the section's rows render.
 * Its offset is set even for the top, as a recycled native view would
 * otherwise keep the last one's. Key the list on `jumped.count`.
 */
function useJumps(edges: ScrollEdges) {
  const [jumped, setJumped] = useState({ count: 0, index: 0, offset: 0 });
  return {
    jumped,
    to: (start: { index: number; offset: number }) => {
      edges.offset.set(start.offset);
      setJumped({ ...start, count: jumped.count + 1 });
    },
  };
}

/**
 * Every emoji, to react with: recently used first, then Unicode's groups,
 * with a search, a skin tone, and a bar to jump between sections. Custom
 * emoji (#167) join `sections` as sections of their own.
 */
export function EmojiPicker({
  chosen,
  onPick,
  quick,
}: {
  /** The emoji already picked, shown selected. */
  chosen: readonly string[];
  onPick: (picked: Picked) => void;
  /** Your quick reactions, which the picker can edit. */
  quick: QuickReactions;
}) {
  const edited = useEditedQuick(quick);
  const [editing, setEditing] = useState(false);
  const { recent, tone } = useEmojiMemory();
  const search = useSearchText();
  const { edges, props: scroll } = useScrollEdges(false);
  const jumps = useJumps(edges);
  const [width, setWidth] = useState(0);
  const [current, setCurrent] = useState<string>();
  const options = { maxVersion: MAX_VERSION, tone };
  const sections = [
    ...recentSection(DATA, recent),
    ...unicodeSections(DATA, options),
  ];
  const { columns, inset } = gridOf(width);
  const searching = search.query.trim().length > 0;
  const { lines, offsets, starts } = linesOf(
    searching
      ? [resultsSection(searchEmoji(DATA, search.query, options))]
      : sections,
    columns,
  );
  const selected = new Set(
    editing ? quick.reactions.map(({ emoji }) => emoji) : chosen,
  );

  function jump(key: string) {
    const start = starts.find((each) => each.key === key);
    if (start === undefined) return;
    selectionTick();
    setCurrent(key);
    jumps.to(start);
  }

  return (
    <View
      className={cn("flex-1", IS_ANDROID && "bg-background-elevated")}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {IS_ANDROID && (
        <View className="bg-subtle mt-3 h-1 w-8 self-center rounded-full" />
      )}
      <Top
        onChangeText={search.onChangeText}
        tone={tone}
        sections={searching ? [] : sections}
        current={current ?? sections[0]?.key}
        onJump={jump}
        quick={edited}
        width={width}
        editing={editing}
        onEditing={(next) => {
          selectionTick();
          setEditing(next);
        }}
      />
      <View collapsable={false} className="flex-1">
        {width > 0 && (
          <Animated.FlatList
            {...scroll}
            key={jumps.jumped.count}
            initialScrollIndex={
              jumps.jumped.count > 0 ? jumps.jumped.index : undefined
            }
            contentOffset={{ x: 0, y: jumps.jumped.offset }}
            data={lines}
            keyExtractor={(line) => line.key}
            {...WINDOW}
            getItemLayout={(data, index) => lineLayout(data, index, offsets)}
            onViewableItemsChanged={({ viewableItems }) => {
              const first = viewableItems[0]?.item;
              if (first !== undefined) setCurrent(first.section);
            }}
            renderItem={({ item: line, index }) => (
              <FadingLine
                edges={edges}
                offset={offsets[index] ?? 0}
                line={line}
                inset={inset}
                chosen={selected}
                onPick={
                  editing ? (picked) => toggleQuick(edited, picked) : onPick
                }
              />
            )}
            ListEmptyComponent={NO_RESULTS}
            contentContainerStyle={{ paddingBottom: 40 }}
          />
        )}
      </View>
    </View>
  );
}
