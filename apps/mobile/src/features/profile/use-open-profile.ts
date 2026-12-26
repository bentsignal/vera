import { useRouter } from "expo-router";

import { useAccount } from "~/features/messaging/account";
import { usePrefetchSpace } from "~/features/messaging/space-queries";

/**
 * Opens a person's profile as the account the current screen acts as.
 * From a space or one of its channels, pass the space: the profile then
 * has what you may do with them there.
 */
export function useOpenProfile(spaceId?: string) {
  const router = useRouter();
  const { address: account } = useAccount();
  const prefetchSpace = usePrefetchSpace();
  return (address: string) => {
    if (spaceId !== undefined) prefetchSpace(account, spaceId);
    router.push({
      params: { account, address, spaceId },
      pathname: "/profile/[address]",
    });
  };
}
