import type { Space } from "@decentralized-convex/messages";
import type { ReactNode } from "react";
import Animated, { FadeIn } from "react-native-reanimated";
import { Stack, useLocalSearchParams } from "expo-router";

import { AccountScope } from "~/features/messaging/account";
import { useSpace } from "~/features/messaging/spaces";

/**
 * A page a space's page pushes (Text Channels, Members, and so on): its
 * title, then `children` once the space has loaded, fading in. They draw
 * their own `NativeHost`, so header buttons can sit outside it. If the
 * space goes away, the app takes them back to Home (`useRemovedFromSpace`).
 */
export function SpaceSubpage({
  children,
  title,
}: {
  children: (space: Space) => ReactNode;
  title: string;
}) {
  const { account, spaceId } = useLocalSearchParams<{
    /** The signed-in account the space is opened as. */
    account?: string;
    spaceId: string;
  }>();
  return (
    <AccountScope address={account}>
      <Stack.Screen options={{ headerLargeTitleEnabled: false }} />
      <Stack.Title>{title}</Stack.Title>
      <Loaded spaceId={spaceId}>{children}</Loaded>
    </AccountScope>
  );
}

function Loaded({
  children,
  spaceId,
}: {
  children: (space: Space) => ReactNode;
  spaceId: string;
}) {
  const { space } = useSpace(spaceId);
  if (space === undefined) return null;
  return (
    <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1 }}>
      {children(space)}
    </Animated.View>
  );
}
