import { Pressable, Text, View } from "react-native";
import { Link } from "expo-router";

import type { AccountSpace } from "~/features/messaging/spaces";
import { SpaceIcon } from "~/components/space-icon";
import { SymbolIcon } from "~/components/symbol-icon";
import { usernameOf } from "~/features/messaging/profiles";
import { countLabel } from "~/features/messaging/spaces";

export function SpaceRow({
  space,
  showAccount,
}: {
  space: AccountSpace;
  /** Names the account the space belongs to, when several show. */
  showAccount: boolean;
}) {
  return (
    <Link
      href={{
        params: {
          account: space.account,
          name: space.name,
          spaceId: space.spaceId,
        },
        pathname: "/spaces/[spaceId]",
      }}
      asChild
    >
      <Pressable className="active:bg-fill flex-row items-center gap-3 pl-4">
        <SpaceIcon name={space.name} uri={space.photoUrl} />
        <View className="border-b-hairline border-separator flex-1 flex-row items-center gap-2 py-3 pr-4">
          <View className="flex-1 gap-0.5">
            <Text className="text-headline text-foreground font-semibold">
              {space.name}
            </Text>
            <Text numberOfLines={1} className="text-subhead text-muted">
              {[
                countLabel(
                  space.members.length,
                  space.moreMembers === true,
                  "member",
                ),
                countLabel(
                  space.channels.length,
                  space.moreChannels === true,
                  "channel",
                ),
                ...(showAccount ? [usernameOf(space.account)] : []),
              ].join(" · ")}
            </Text>
          </View>
          {space.unreadCount > 0 && (
            <View className="bg-accent size-2.5 rounded-full" />
          )}
          <SymbolIcon
            name={{ android: "chevron_right", ios: "chevron.right" }}
            size={14}
            weight="semibold"
            tintColorClassName="accent-subtle"
          />
        </View>
      </Pressable>
    </Link>
  );
}
