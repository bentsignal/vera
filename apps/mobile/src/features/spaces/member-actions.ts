import type { Space, SpaceMember } from "@decentralized-convex/messages";
import { Alert } from "react-native";
import { useRouter } from "expo-router";

import { useAccount } from "~/features/messaging/account";
import {
  useSpaceActions,
  useSpaceMembers,
  useSpaceRoles,
} from "~/features/messaging/spaces";
import { canAssignRoles, canRemove } from "./permissions";
import { useMemberSearch } from "./space-search";

/**
 * What you may do with a member of `space`, each undefined when you may
 * not: change their Roles (`manageRoles`) and remove them
 * (`removeMembers`), only for people ranked below you.
 */
export function useMemberActions(space: Space) {
  const router = useRouter();
  const { address: account } = useAccount();
  const { removeMember } = useSpaceActions();
  const roles = useSpaceRoles(space.spaceId);
  const { spaceId } = space;

  function confirmRemove(accountId: string, name: string) {
    Alert.alert(`Remove ${name} from ${space.name}?`, undefined, [
      { style: "cancel", text: "Cancel" },
      {
        onPress: () =>
          void removeMember
            .mutateAsync({ accountId, spaceId })
            .catch(() =>
              Alert.alert(
                "Couldn't Remove Member",
                "Check your connection and try again.",
              ),
            ),
        style: "destructive",
        text: "Remove",
      },
    ]);
  }

  return (member: SpaceMember, name: string) => {
    const { accountId } = member;
    return {
      openRoles: canAssignRoles(space, member, roles)
        ? () =>
            router.push({
              params: { account, accountId, spaceId },
              pathname: "/member-roles",
            })
        : undefined,
      remove: canRemove(space, member, roles)
        ? () => confirmRemove(accountId, name)
        : undefined,
    };
  };
}

/** Someone in a space, looked up on its host if they aren't loaded. */
export function useSpaceMember(space: Space, accountId: string) {
  const { members } = useSpaceMembers(space);
  const loaded = members.find((each) => each.accountId === accountId);
  const missing = loaded === undefined && space.moreMembers === true;
  const found = useMemberSearch(space.spaceId, missing ? accountId : "");
  return loaded ?? found.data?.find((each) => each.accountId === accountId);
}
