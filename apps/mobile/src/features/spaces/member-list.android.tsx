import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LegendList } from "@legendapp/list/react-native";

import type { MemberListProps } from "./member-list-types";
import type { Standing } from "./standing";
import { Avatar } from "~/components/avatar";
import { ANDROID_TAB_BAR } from "~/components/tab-bar";
import { useProfile, useProfileState } from "~/features/messaging/profiles";
import {
  endsOf,
  ROW_GAP,
  SECTION_GAP,
  segmentCorners,
  useFormColors,
} from "./form-segments";
import { LOAD_AHEAD } from "./member-list-types";
import { StandingLabel } from "./standing-label";

const ROW_HEIGHT = 72;
/** About a screen of rows, for `onEndReachedThreshold`, in screens. */
const SCREEN_ROWS_HEIGHT = 720;

/** The members, the Invited title and the people invited, as rows. */
function itemsOf({ invited, members }: MemberListProps) {
  return [
    ...members.map((member, index) => ({
      ends: endsOf(index, members.length),
      kind: "member" as const,
      member,
    })),
    ...(invited.length === 0 ? [] : [{ kind: "title" as const }]),
    ...invited.map((address, index) => ({
      address,
      ends: endsOf(index, invited.length),
      kind: "invited" as const,
    })),
  ];
}

/**
 * Android `MemberList`: React Native rows drawn like the Material form
 * around them, in a list that draws only the rows on screen. A form
 * section draws every row at once, and a space's every page of members
 * stalled scrolling as it arrived. See `member-list.tsx`.
 */
export function MemberList(props: MemberListProps) {
  const { inTab, onInvitedPress, onMemberPress, onMore, standingOf } = props;
  const colors = useFormColors();
  const insets = useSafeAreaInsets();
  const items = itemsOf(props);
  const bottom = 16 + insets.bottom + (inTab ? ANDROID_TAB_BAR : 0);
  return (
    <>
      <KeepProfiles
        addresses={[
          ...props.members.map((member) => member.accountId),
          ...props.invited,
        ]}
      />
      <LegendList
        data={items}
        keyExtractor={(item) =>
          item.kind === "member"
            ? item.member.accountId
            : item.kind === "invited"
              ? `invited:${item.address}`
              : "title"
        }
        estimatedItemSize={ROW_HEIGHT}
        // People's rows are a known height, so none waits to be measured.
        getFixedItemSize={(item) =>
          item.kind === "title"
            ? undefined
            : ROW_HEIGHT + (item.ends.bottom ? 0 : ROW_GAP)
        }
        getItemType={(item) => item.kind}
        // Rows are drawn well ahead, so a fast fling doesn't outrun them.
        drawDistance={1000}
        recycleItems
        // More starts loading `LOAD_AHEAD` rows (about eight screens)
        // before the end.
        onEndReached={onMore}
        onEndReachedThreshold={(LOAD_AHEAD * ROW_HEIGHT) / SCREEN_ROWS_HEIGHT}
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          <View
            className="justify-center px-8"
            style={{
              backgroundColor: colors.surfaceContainer,
              height: ROW_HEIGHT,
              ...segmentCorners({ bottom: true, top: true }),
            }}
          >
            <Text className="text-muted text-[16px]">No Results</Text>
          </View>
        }
        style={{ backgroundColor: colors.surface, flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16 }}
        // Room under the last row for the tab bar and the gesture bar.
        ListFooterComponent={<View style={{ height: bottom }} />}
        renderItem={({ item }) => {
          switch (item.kind) {
            case "member":
              return (
                <PersonRow
                  address={item.member.accountId}
                  color={colors.surfaceContainer}
                  ends={item.ends}
                  standing={standingOf(item.member)}
                  onPress={() => onMemberPress(item.member)}
                />
              );
            case "invited":
              return (
                <PersonRow
                  address={item.address}
                  color={colors.surfaceContainer}
                  ends={item.ends}
                  onPress={() => onInvitedPress(item.address)}
                />
              );
            case "title":
              return (
                <Text
                  className="px-4 pb-2 text-[16px] font-medium"
                  style={{
                    color: colors.onSurfaceVariant,
                    paddingTop: SECTION_GAP,
                  }}
                >
                  Invited
                </Text>
              );
          }
        }}
      />
    </>
  );
}

/**
 * Keeps everyone loaded subscribed to, drawing nothing. Rows only on
 * screen read their own, and a fast scroll otherwise started and dropped
 * a subscription for every row it passed, which held up drawing them.
 */
function KeepProfiles({ addresses }: { addresses: readonly string[] }) {
  useProfileState(addresses);
  return null;
}

/**
 * Someone in the list: their name over their address, and their role. It
 * reads their own profile, so a name arriving redraws just its row.
 */
function PersonRow({
  address,
  color,
  ends,
  onPress,
  standing = null,
}: {
  address: string;
  color: string;
  ends: ReturnType<typeof endsOf>;
  onPress: () => void;
  standing?: Standing | null;
}) {
  const profile = useProfile(address);
  return (
    <Pressable
      android_ripple={{ foreground: true }}
      className="flex-row items-center gap-4 px-8"
      style={{
        backgroundColor: color,
        height: ROW_HEIGHT,
        marginBottom: ends.bottom ? 0 : ROW_GAP,
        ...segmentCorners(ends),
      }}
      onPress={onPress}
    >
      <Avatar name={profile.displayName} size="row" uri={profile.avatarUrl} />
      <View className="flex-1">
        <Text className="text-foreground text-[16px]" numberOfLines={1}>
          {profile.displayName}
        </Text>
        <Text className="text-muted text-[14px]" numberOfLines={1}>
          {address}
        </Text>
      </View>
      {standing !== null && (
        <View className="flex-row items-center gap-2">
          <StandingLabel standing={standing} />
        </View>
      )}
    </Pressable>
  );
}
