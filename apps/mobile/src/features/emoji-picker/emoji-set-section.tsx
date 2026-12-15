import type { CustomEmoji } from "@decentralized-convex/messages";
import { Image } from "expo-image";
import { customEmojiText } from "@decentralized-convex/messages";
import { FieldGroup, Text } from "@expo/ui";

import type { PendingEmoji } from "./use-custom-emoji";
import { showActionSheet } from "~/components/action-sheet";
import { ListItem } from "~/components/list-item";
import { SymbolIcon } from "~/components/symbol-icon";

const ROW_EMOJI = 30;

const MORE = (
  <SymbolIcon
    name={{ android: "more_horiz", ios: "ellipsis.circle" }}
    size={20}
    tintColorClassName="accent-accent"
  />
);

function EmojiImage({
  uri,
  dimmed = false,
}: {
  uri: string;
  dimmed?: boolean;
}) {
  return (
    <Image
      source={{ uri }}
      contentFit="contain"
      transition={150}
      style={{ height: ROW_EMOJI, opacity: dimmed ? 0.5 : 1, width: ROW_EMOJI }}
    />
  );
}

/** The row that adds an emoji to the set. */
export function AddEmojiSection({ onAdd }: { onAdd: () => void }) {
  return (
    <FieldGroup.Section>
      <ListItem
        leading={
          <SymbolIcon
            name={{ android: "add_circle", ios: "plus.circle.fill" }}
            size={22}
            tintColorClassName="accent-accent"
          />
        }
        onPress={onAdd}
      >
        <Text>Add Emoji</Text>
      </ListItem>
    </FieldGroup.Section>
  );
}

/**
 * A set's emoji, each with its image and `:name:`; ones still uploading
 * show dimmed from the device. For someone who can change the set, each
 * has an ellipsis, and tapping it offers to remove it.
 */
export function EmojiSetSection({
  emoji,
  pending,
  onRemove,
}: {
  emoji: readonly CustomEmoji[];
  pending: readonly PendingEmoji[];
  /** Absent for someone who can't change the set. */
  onRemove?: (emoji: CustomEmoji) => void;
}) {
  if (emoji.length === 0 && pending.length === 0) return null;
  function confirmRemove(each: CustomEmoji) {
    if (onRemove === undefined) return;
    showActionSheet(
      [
        {
          destructive: true,
          label: "Remove Emoji",
          onPress: () => onRemove(each),
        },
      ],
      customEmojiText(each.name),
    );
  }
  return (
    <FieldGroup.Section>
      {pending.map((each) => (
        <ListItem
          key={each.id}
          leading={<EmojiImage uri={each.localUri} dimmed />}
        >
          <Text>{customEmojiText(each.name)}</Text>
        </ListItem>
      ))}
      {emoji.map((each) => (
        <ListItem
          key={each.id}
          leading={<EmojiImage uri={each.url} />}
          trailing={onRemove === undefined ? undefined : MORE}
          onPress={
            onRemove === undefined ? undefined : () => confirmRemove(each)
          }
        >
          <Text>{customEmojiText(each.name)}</Text>
        </ListItem>
      ))}
    </FieldGroup.Section>
  );
}
