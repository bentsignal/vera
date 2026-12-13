import { useEffect, useEffectEvent, useState } from "react";
import { Alert } from "react-native";
import { useGlobalSearchParams, useRouter } from "expo-router";
// eslint-disable-next-line no-restricted-imports -- Watches whichever space the screen in front is in; there's no route loader for it.
import { useQuery } from "@tanstack/react-query";
import { pdsQuery } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import type { ScreenSpace } from "./removal";
import { useAccount } from "~/features/messaging/account";
import { pdsResult, pdsResultOr } from "~/features/messaging/results";
import { leftOnPurpose, screenSpace, wasRemoved } from "./removal";

/** A space that went away while the screen in front was inside it. */
interface Lost extends ScreenSpace {
  readonly name: string;
}

/**
 * The space the screen in front is inside (`screenSpace`), kept once
 * known: a channel's conversation stops naming its space the moment the
 * person is removed from it.
 */
function useScreenSpace() {
  const params = useGlobalSearchParams();
  const { address } = useAccount();
  const account = typeof params.account === "string" ? params.account : address;
  const named =
    typeof params.conversationId === "string"
      ? params.conversationId
      : undefined;
  // The same query the channel's screen follows, so its space is known as
  // soon as the screen's is.
  const { data: channelSpace } = useQuery(
    pdsQuery({
      args: { conversationId: named ?? "" },
      options: {
        enabled: named !== undefined,
        select: (result) => pdsResultOr(result, null)?.[0]?.spaceId,
      },
      query: pds.messages.conversation,
      session: account,
    }),
  );
  const found = screenSpace(params, address, () => channelSpace);
  const screenKey = JSON.stringify([
    account,
    params.spaceId,
    params.conversationId,
  ]);
  const [kept, setKept] = useState({ key: screenKey, space: found });
  if (
    kept.key !== screenKey ||
    (found !== null && found.spaceId !== kept.space?.spaceId)
  ) {
    setKept({ key: screenKey, space: found });
  }
  return kept.key === screenKey ? (kept.space ?? found) : found;
}

/**
 * Takes someone back to Home with an alert when they're removed from a
 * space (or it's deleted) while the screen in front is inside it: the
 * space, one of its channels or threads, or anything else that names the
 * space or a channel in its route (`screenSpace`). It watches that one
 * space's own query, so it works however many spaces and channels there
 * are (lists like Home's Spaces show only some). Screens elsewhere stay
 * put, and leaving on your own (`markLeaving`) shows nothing. Mounted
 * once, in the app's layout.
 */
export function useRemovedFromSpace() {
  const router = useRouter();
  const { address } = useAccount();
  const watched = useScreenSpace();
  const { data } = useQuery(
    pdsQuery({
      args: { spaceId: watched?.spaceId ?? "" },
      options: {
        enabled: watched !== null,
        select: (result) => pdsResult(result)?.[0],
      },
      query: pds.messages.space,
      session: watched?.account ?? address,
    }),
  );
  // The space as last answered, to notice it going.
  const [seen, setSeen] = useState<{ data: typeof data; lost: Lost | null }>({
    data: undefined,
    lost: null,
  });
  if (data !== seen.data) {
    const lost =
      watched !== null && seen.data != null && wasRemoved(seen.data, data)
        ? { ...watched, name: seen.data.name }
        : null;
    setSeen({ data, lost });
  }

  const onLost = useEffectEvent((lost: Lost) => {
    if (leftOnPurpose(lost.account, lost.spaceId)) return;
    router.dismissTo("/");
    Alert.alert(`You were removed from ${lost.name}`);
  });
  // eslint-disable-next-line no-restricted-syntax -- A space disappearing from a live query isn't an event any screen handles; only watching the query can catch the moment it goes.
  useEffect(() => {
    if (seen.lost !== null) onLost(seen.lost);
  }, [seen.lost]);
}
