import { FlatList, Platform, StyleSheet, View } from "react-native";

import type { MentionCandidate } from "./mention-text";
import type { PickerItem } from "~/features/emoji-picker/emoji-catalog";
import { GesturePressable } from "~/components/gesture-pressable";
import { GlassSurface } from "~/components/glass-surface";
import { ReactionEmoji } from "~/features/emoji-picker/reaction-emoji";
import { MentionPicker } from "./mention-picker";

const CELL = 44;
/** The composer's sides while typing, lining the list up with the field. */
const TYPING_EDGE = { android: 12, ios: 16 };
const EMOJI = 28;
/** iOS draws it in glass, which brings its own edge and depth. */
const GLASS = Platform.OS === "ios";

/**
 * The emoji a `:name` being typed could be, in a row over the message
 * field, custom emoji first. Tapping one puts it in the message. Like the
 * @mention list, it comes and goes at once and keeps the keyboard up.
 */
export function EmojiSuggestions({
  items,
  inset,
  onPick,
}: {
  items: readonly PickerItem[];
  /** Space from the screen's sides, lining it up with the field. */
  inset: number;
  onPick: (item: PickerItem) => void;
}) {
  return (
    <View
      className="mb-1.5 rounded-[22px]"
      style={{
        boxShadow: GLASS ? undefined : "0 4px 16px rgba(0, 0, 0, 0.12)",
        marginHorizontal: inset,
      }}
    >
      <GlassSurface
        className="overflow-hidden rounded-[22px]"
        androidClassName="bg-background border-separator"
        style={GLASS ? undefined : { borderWidth: StyleSheet.hairlineWidth }}
      >
        <FlatList
          horizontal
          data={items}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => (
            <GesturePressable
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={() => onPick(item)}
              className="items-center justify-center rounded-full"
              pressedClassName="bg-fill"
              style={{ height: CELL, width: CELL }}
            >
              <ReactionEmoji token={item.key} size={EMOJI} />
            </GesturePressable>
          )}
          keyboardShouldPersistTaps="always"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 4 }}
          accessibilityLabel="Emoji to add"
        />
      </GlassSurface>
    </View>
  );
}

/**
 * What's offered over the message field as you type: the people an `@`
 * can mention, or else the emoji a `:name` could be.
 */
export function Suggestions({
  people,
  onMention,
  entry,
}: {
  people: readonly MentionCandidate[];
  onMention: (person: MentionCandidate) => void;
  /** The emoji a `:name` could be (`useEmojiEntry`). */
  entry: {
    suggested: readonly PickerItem[];
    pick: (item: PickerItem) => void;
  };
}) {
  const inset = Platform.OS === "ios" ? TYPING_EDGE.ios : TYPING_EDGE.android;
  if (people.length > 0) {
    return <MentionPicker people={people} inset={inset} onPick={onMention} />;
  }
  if (entry.suggested.length === 0) return null;
  return (
    <EmojiSuggestions
      items={entry.suggested}
      inset={inset}
      onPick={entry.pick}
    />
  );
}
