import type { Channel } from "@decentralized-convex/messages";
import { Pressable, View } from "react-native";
import { Button, FieldGroup } from "@expo/ui";
import { List } from "@expo/ui/swift-ui";
import { deleteDisabled } from "@expo/ui/swift-ui/modifiers";

import type { ArrangeListProps } from "./arrange-list-types";
import { Avatar } from "~/components/avatar";
import { FieldList } from "~/components/field-list";
import { ListItem } from "~/components/list-item";
import { NativeHost } from "~/components/native-host";
import { SymbolIcon } from "~/components/symbol-icon";
import { moved } from "~/lib/moved";
import {
  closeSections,
  editingList,
  firstSection,
  linkButton,
} from "~/lib/ui-modifiers";

/**
 * Channels to drag into order, with iOS's own handles, over others to add
 * to them. `arrange-list.android.tsx` is the Android version.
 */
export function ArrangeList({
  header,
  items,
  onMore,
  onReorder,
  others = [],
  pins,
}: ArrangeListProps) {
  const first = header === undefined ? firstSection : undefined;
  const more = onMore !== undefined && (
    <Button
      label="Show More"
      variant="text"
      modifiers={linkButton}
      onPress={onMore}
    />
  );
  function onMove([from]: number[], destination: number) {
    const channel = from === undefined ? undefined : items[from];
    if (from === undefined || channel === undefined) return;
    // SwiftUI counts the row it's taking out.
    const to = destination > from ? destination - 1 : destination;
    if (to === from) return;
    onReorder(
      moved(items, from, to).map((each) => each.conversationId),
      channel.conversationId,
    );
  }
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList modifiers={[...closeSections, ...editingList]}>
        {header}
        {items.length > 0 && (
          <FieldGroup.Section modifiers={first}>
            <List.ForEach onMove={onMove}>
              {items.map((channel) => (
                <Row
                  key={channel.conversationId}
                  channel={channel}
                  pins={pins}
                />
              ))}
            </List.ForEach>
            {others.length === 0 && more}
          </FieldGroup.Section>
        )}
        {others.length > 0 && (
          <FieldGroup.Section
            modifiers={items.length === 0 ? first : undefined}
          >
            {others.map((channel) => (
              <Row key={channel.conversationId} channel={channel} pins={pins} />
            ))}
            {more}
          </FieldGroup.Section>
        )}
      </FieldList>
    </NativeHost>
  );
}

/** A channel, after its plus (the whole row adds it) or minus. */
function Row({
  channel,
  pins,
}: Pick<ArrangeListProps, "pins"> & { channel: Channel }) {
  const pinned = pins?.isPinned(channel) === true;
  return (
    <ListItem
      leading={
        <View className="flex-row items-center gap-3">
          {pins !== undefined && (
            <Pressable
              accessibilityLabel={`${pinned ? "Unpin" : "Pin"} ${channel.name}`}
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => pins.onToggle(channel)}
            >
              <SymbolIcon
                name={pinned ? "minus.circle.fill" : "plus.circle.fill"}
                size={22}
                tintColor={pinned ? "#FF3B30" : "#34C759"}
              />
            </Pressable>
          )}
          <Avatar
            channel
            name={channel.name}
            size="sm"
            uri={channel.photoUrl}
          />
        </View>
      }
      modifiers={[deleteDisabled()]}
      onPress={
        pins === undefined || pinned ? undefined : () => pins.onToggle(channel)
      }
    >
      {channel.name}
    </ListItem>
  );
}
