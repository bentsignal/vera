import type { PdsOptimisticLocalStore } from "@decentralized-convex/tanstack-query";
import { useMutation } from "@tanstack/react-query";
import { pdsMutation } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import { useAccount } from "./account";
import { showUpdateChannel } from "./channel-settings";
import { updateSpace } from "./space-cache";

// A space's name, photo, and banner, and a channel's name and photo, each
// shown the moment it's changed.

function showUpdateSpace(
  store: PdsOptimisticLocalStore,
  args: {
    bannerUrl?: string | null;
    name?: string;
    photoUrl?: string | null;
    spaceId: string;
  },
) {
  updateSpace(store, args.spaceId, (space) => ({
    ...space,
    ...(args.name === undefined ? {} : { name: args.name.trim() }),
    ...(args.photoUrl === undefined
      ? {}
      : { photoUrl: args.photoUrl ?? undefined }),
    ...(args.bannerUrl === undefined
      ? {}
      : { bannerUrl: args.bannerUrl ?? undefined }),
  }));
}

/** Changing spaces and channels as the scoped account. */
export function useSpaceUpdates() {
  const { address: session } = useAccount();
  return {
    updateChannel: useMutation(
      pdsMutation({
        mutation: pds.messages.updateChannel,
        optimisticUpdate: showUpdateChannel,
        session,
      }),
    ),
    updateSpace: useMutation(
      pdsMutation({
        mutation: pds.messages.updateSpace,
        optimisticUpdate: showUpdateSpace,
        session,
      }),
    ),
  };
}
