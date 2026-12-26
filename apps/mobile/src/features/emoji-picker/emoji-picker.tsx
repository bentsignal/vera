import { useState } from "react";
import { FlatList, Platform, Text, View } from "react-native";

import type { Picked, PickerSection, SkinTone } from "./emoji-catalog";
import type { useQuickReactions } from "./quick-reactions";
import { FadingEdges, useFadingEdgeLength } from "~/components/fading-edges";
import { useAccount } from "~/features/messaging/account";
import { useSearchText } from "~/features/search/use-search-query";
import { cn } from "~/lib/cn";
import { selectionTick } from "~/lib/native-extras";
import {
  addsToSpaceEmoji,
  customSection,
  emojiToken,
  offeredIn,
  searchCustom,
} from "./custom-emoji";
import {
  emojiDataFrom,
  emojiVersionFor,
  searchEmoji,
  unicodeSections,
} from "./emoji-catalog";
import emojiData from "./emoji-data.json";
import { gridOf, lineLayout, linesOf } from "./emoji-lines";
import {
  GridLine,
  SearchField,
  SectionBar,
  TonePicker,
} from "./emoji-picker-parts";
import { setSkinTone, useEmojiMemory } from "./emoji-store";
import { toggleQuick } from "./quick-reactions";
import { QuickRowEditing, useEditedQuick } from "./quick-row-editor";
import { recentSection } from "./recent-emoji";
import { useCustomScope } from "./use-custom-emoji";

type QuickReactions = ReturnType<typeof useQuickReactions>;
type EditedQuick = ReturnType<typeof useEditedQuick>;

const DATA = emojiDataFrom(emojiData);
const MAX_VERSION = emojiVersionFor(Platform.OS, Platform.Version);
const IS_ANDROID = Platform.OS === "android";
/** How far the list fades out under the bar above it, once scrolled. */
const FADE = 28;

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
function useJumps() {
  const [jumped, setJumped] = useState({ count: 0, index: 0, offset: 0 });
  return {
    jumped,
    to: (start: { index: number; offset: number }) => {
      setJumped({ ...start, count: jumped.count + 1 });
    },
  };
}

/** A channel's space, whose custom emoji the picker offers. */
interface PickerSpace {
  readonly id: string;
  readonly name: string;
}

/** The section bar's one button for every other space you're in. */
const SPACES_ICON = { android: "stacks", ios: "square.stack" } as const;

/**
 * The picker's sections: your custom emoji, the space's, then your other
 * spaces' (one button in the bar), recently used, then Unicode's groups.
 * While searching, `shown` is the results instead.
 */
function usePickerSections(
  space: PickerSpace | undefined,
  query: string,
  addable: boolean,
) {
  const { recent, tone } = useEmojiMemory();
  const { address } = useAccount();
  const custom = useCustomScope(space?.id);
  const options = { maxVersion: MAX_VERSION, tone };
  // A space's emoji take adds from accounts on its host (`addsToSpaceEmoji`)
  // that may add there (`addEmoji`).
  // The channel's space shows its add cell even with no emoji yet; your
  // other spaces only once they have some, so empty ones don't pile up.
  function addsTo(id: string) {
    return addable && addsToSpaceEmoji(address, id) && custom.adds.has(id);
  }
  const sections = [
    ...customSection("mine", "Your Emojis", custom.mine, addable),
    ...(space === undefined
      ? []
      : customSection(space.id, space.name, custom.space, addsTo(space.id))),
    ...custom.others.flatMap(({ emoji, id, name }) =>
      customSection(
        id,
        name,
        emoji ?? [],
        addsTo(id) && (emoji?.length ?? 0) > 0,
      ).map((section) => ({
        ...section,
        group: "Your Spaces",
        icon: SPACES_ICON,
      })),
    ),
    ...recentSection(DATA, recent, (picked) => offeredIn(picked, custom.scope)),
    ...unicodeSections(DATA, options),
  ];
  const searching = query.trim().length > 0;
  const results = [
    ...searchCustom(
      [
        custom.mine,
        custom.space,
        ...custom.others.map(({ emoji }) => emoji ?? []),
      ],
      query,
    ),
    ...searchEmoji(DATA, query, options),
  ];
  return {
    searching,
    sections,
    shown: searching ? [resultsSection(results)] : sections,
    tone,
  };
}

/** What an add cell does: adds to its section's set ("mine" is yours). */
function adderOf(
  sections: readonly PickerSection[],
  onAdd: ((spaceId: string | undefined, count: number) => void) | undefined,
) {
  if (onAdd === undefined) return undefined;
  return (key: string) => {
    const count = sections.find((each) => each.key === key)?.items.length;
    onAdd(key === "mine" ? undefined : key, count ?? 0);
  };
}

/**
 * Every emoji, to react with: your custom emoji, a channel's space's, and
 * your other spaces' first, then recently used and Unicode's groups, with a search, a skin
 * tone, and a bar to jump between sections.
 */
export function EmojiPicker({
  chosen,
  space,
  onPick,
  onAdd,
  quick,
}: {
  /** The emoji already picked (`emojiToken`s), shown selected. */
  chosen: readonly string[];
  /** A channel's space, whose custom emoji are offered too. */
  space?: PickerSpace;
  onPick: (picked: Picked) => void;
  /**
   * Adds a custom emoji to yours (no `spaceId`) or a space's, from the cell
   * at the end of that set, which has `count` emoji.
   */
  onAdd?: (spaceId: string | undefined, count: number) => void;
  /** Your quick reactions, which the picker can edit. */
  quick: QuickReactions;
}) {
  const edited = useEditedQuick(quick);
  const [editing, setEditing] = useState(false);
  const search = useSearchText();
  const { searching, sections, shown, tone } = usePickerSections(
    space,
    search.query,
    onAdd !== undefined,
  );
  const jumps = useJumps();
  const fades = useFadingEdgeLength({ start: FADE });
  const [width, setWidth] = useState(0);
  const [current, setCurrent] = useState<string>();
  const { columns, inset } = gridOf(width);
  const { lines, offsets, starts } = linesOf(shown, columns);
  const addTo = adderOf(sections, onAdd);
  const selected = new Set(editing ? quick.reactions.map(emojiToken) : chosen);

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
      <FadingEdges start={FADE} style={{ flex: 1 }}>
        {width > 0 && (
          <FlatList
            key={jumps.jumped.count}
            initialScrollIndex={
              jumps.jumped.count > 0 ? jumps.jumped.index : undefined
            }
            contentOffset={{ x: 0, y: jumps.jumped.offset }}
            data={lines}
            keyExtractor={(line) => line.key}
            {...WINDOW}
            {...fades}
            getItemLayout={(data, index) => lineLayout(data, index, offsets)}
            onViewableItemsChanged={({ viewableItems }) => {
              const first = viewableItems[0]?.item;
              if (first !== undefined) setCurrent(first.section);
            }}
            renderItem={({ item: line }) => (
              <GridLine
                line={line}
                inset={inset}
                chosen={selected}
                onPick={
                  editing ? (picked) => toggleQuick(edited, picked) : onPick
                }
                onAdd={editing ? undefined : addTo}
              />
            )}
            ListEmptyComponent={NO_RESULTS}
            contentContainerStyle={{ paddingBottom: 40 }}
          />
        )}
      </FadingEdges>
    </View>
  );
}
