import type { ModifierConfig } from "@expo/ui/jetpack-compose/modifiers";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text, ListItem as UIListItem } from "@expo/ui";
import { LazyColumn } from "@expo/ui/jetpack-compose";
import {
  background,
  clickable,
  clip,
  fillMaxSize,
  padding,
  Shapes,
} from "@expo/ui/jetpack-compose/modifiers";

import type { MemberListProps } from "./member-list-types";
import type { Standing } from "./standing";
import { Avatar } from "~/components/avatar";
import { NativeHost } from "~/components/native-host";
import { RowTrailing } from "~/components/row-trailing";
import { ANDROID_TAB_BAR } from "~/components/tab-bar";
import { useProfile } from "~/features/messaging/profiles";
import { secondaryTextStyle } from "~/lib/colors";
import { nestedListItemColors, onShown } from "~/lib/ui-modifiers";
import { endsOf, ROW_GAP, SECTION_GAP, useFormColors } from "./form-segments";
import { LOAD_AHEAD } from "./member-list-types";
import { StandingLabel } from "./standing-label";

/** A row's shape: round at its card's ends, nearly square between. */
function segmentShape(ends: ReturnType<typeof endsOf>) {
  const top = ends.top ? 20 : 4;
  const bottom = ends.bottom ? 20 : 4;
  return clip(
    Shapes.RoundedCorner({
      bottomEnd: bottom,
      bottomStart: bottom,
      topEnd: top,
      topStart: top,
    }),
  );
}

/**
 * Android `MemberList`: a Compose lazy list, each person its own item,
 * drawn like the Material form around it. Compose draws only the rows on
 * screen and scrolls them itself, so a fast scroll never waits on
 * JavaScript, which a React Native list did on slower phones, leaving
 * rows blank. See `member-list.tsx`.
 */
export function MemberList({
  inTab,
  invited,
  members,
  onInvitedPress,
  onMemberPress,
  onMore,
  standingOf,
}: MemberListProps) {
  const colors = useFormColors();
  const insets = useSafeAreaInsets();
  const more = onMore === undefined ? [] : onShown(onMore);
  const color = colors.surfaceContainer;
  return (
    <NativeHost style={{ flex: 1 }}>
      <LazyColumn
        verticalArrangement={{ spacedBy: ROW_GAP }}
        contentPadding={{
          bottom: 16 + insets.bottom + (inTab ? ANDROID_TAB_BAR : 0),
          end: 16,
          start: 16,
          top: 16,
        }}
        modifiers={[fillMaxSize(), background(colors.surface)]}
      >
        {members.map((member, index) => (
          <PersonRow
            key={member.accountId}
            address={member.accountId}
            color={color}
            ends={endsOf(index, members.length)}
            // The last rows loaded ask for more as they scroll in.
            modifiers={index >= members.length - LOAD_AHEAD ? more : []}
            standing={standingOf(member)}
            onPress={() => onMemberPress(member)}
          />
        ))}
        {members.length + invited.length === 0 && (
          <UIListItem
            colors={nestedListItemColors}
            modifiers={[
              segmentShape({ bottom: true, top: true }),
              background(color),
            ]}
          >
            <Text textStyle={secondaryTextStyle}>No Results</Text>
          </UIListItem>
        )}
        {invited.length > 0 && (
          <Text
            textStyle={{
              color: colors.onSurfaceVariant,
              fontSize: 16,
              fontWeight: "500",
            }}
            modifiers={[padding(16, SECTION_GAP - ROW_GAP, 16, 8 - ROW_GAP)]}
          >
            Invited
          </Text>
        )}
        {invited.map((address, index) => (
          <PersonRow
            key={`invited:${address}`}
            address={address}
            color={color}
            ends={endsOf(index, invited.length)}
            onPress={() => onInvitedPress(address)}
          />
        ))}
      </LazyColumn>
    </NativeHost>
  );
}

/**
 * Someone in the list: their name over their address, and their role. It
 * reads their own profile, so a name arriving redraws just its row.
 */
function PersonRow({
  address,
  color,
  ends,
  modifiers = [],
  onPress,
  standing = null,
}: {
  address: string;
  color: string;
  ends: ReturnType<typeof endsOf>;
  /** Such as `onShown`, to load more. */
  modifiers?: ModifierConfig[];
  onPress: () => void;
  standing?: Standing | null;
}) {
  const profile = useProfile(address);
  return (
    <UIListItem
      colors={nestedListItemColors}
      leading={
        <Avatar name={profile.displayName} size="row" uri={profile.avatarUrl} />
      }
      supportingText={
        <Text numberOfLines={1} textStyle={secondaryTextStyle}>
          {address}
        </Text>
      }
      trailing={
        standing !== null && (
          <RowTrailing>
            <StandingLabel standing={standing} />
          </RowTrailing>
        )
      }
      // Clipped before it takes taps, so the ripple has the row's corners.
      modifiers={[
        segmentShape(ends),
        clickable(onPress),
        background(color),
        ...modifiers,
      ]}
    >
      <Text numberOfLines={1}>{profile.displayName}</Text>
    </UIListItem>
  );
}
