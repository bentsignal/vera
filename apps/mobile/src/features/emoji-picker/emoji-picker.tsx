import type { FlatList as FlatListType } from "react-native";
import { useRef, useState } from "react";
import { FlatList, Platform, Text, View } from "react-native";

import type { Picked, PickerSection, SkinTone } from "./emoji-catalog";
import type { Line } from "./emoji-lines";
import type { useQuickReactions } from "./quick-reactions";
import { useSearchText } from "~/features/search/use-search-query";
import { cn } from "~/lib/cn";
import { selectionTick } from "~/lib/native-extras";
import {
  emojiDataFrom,
  emojiVersionFor,
  searchEmoji,
  unicodeSections,
} from "./emoji-catalog";
import emojiData from "./emoji-data.json";
import { gridOf, lineLayout, linesOf, sectionAt } from "./emoji-lines";
import {
  GridLine,
  SearchField,
  SectionBar,
  TonePicker,
} from "./emoji-picker-parts";
import { setSkinTone, useEmojiMemory } from "./emoji-store";
import { toggleQuick } from "./quick-reactions";
import { QuickRowEditing } from "./quick-row-editor";
import { recentSection } from "./recent-emoji";

type QuickReactions = ReturnType<typeof useQuickReactions>;

const DATA = emojiDataFrom(emojiData);
const MAX_VERSION = emojiVersionFor(Platform.OS, Platform.Version);
const IS_ANDROID = Platform.OS === "android";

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
}: {
  onChangeText: (text: string) => void;
  tone: SkinTone;
  /** The sections to jump between, or none while searching. */
  sections: readonly PickerSection[];
  current: string | undefined;
  onJump: (key: string) => void;
  quick: QuickReactions;
  editing: boolean;
  onEditing: (editing: boolean) => void;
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
          reactions={quick.reactions}
          onChange={quick.set}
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
  const [editing, setEditing] = useState(false);
  const { recent, tone } = useEmojiMemory();
  const search = useSearchText();
  const list = useRef<FlatListType<Line>>(null);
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
    list.current?.scrollToOffset({ animated: false, offset: start.offset });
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
        quick={quick}
        editing={editing}
        onEditing={(next) => {
          selectionTick();
          setEditing(next);
        }}
      />
      <View collapsable={false} className="flex-1">
        {width > 0 && (
          <FlatList
            ref={list}
            data={lines}
            keyExtractor={(line) => line.key}
            // About a screen of emoji either side, and none of the rest in
            // the native views: the sheet redraws every emoji it holds on
            // each frame while it's dragged.
            initialNumToRender={14}
            maxToRenderPerBatch={8}
            windowSize={3}
            removeClippedSubviews
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            getItemLayout={(data, index) => lineLayout(data, index, offsets)}
            onScroll={(event) => {
              if (searching) return;
              const at = sectionAt(starts, event.nativeEvent.contentOffset.y);
              if (at !== undefined && at !== current) setCurrent(at);
            }}
            scrollEventThrottle={32}
            renderItem={({ item: line }) => (
              <GridLine
                line={line}
                inset={inset}
                chosen={selected}
                onPick={
                  editing ? (picked) => toggleQuick(quick, picked) : onPick
                }
              />
            )}
            ListEmptyComponent={
              <Text className="text-body text-muted pt-10 text-center">
                No Emoji Found
              </Text>
            }
            contentContainerStyle={{ paddingBottom: 40 }}
          />
        )}
      </View>
    </View>
  );
}
