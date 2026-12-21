import type { Space } from "@decentralized-convex/messages";
import { Alert } from "react-native";
import { useRouter } from "expo-router";

import { showActionSheet } from "~/components/action-sheet";
import { useAccount } from "~/features/messaging/account";
import { useProfiles } from "~/features/messaging/profiles";
import { useSpaceActions, useSpaceRoles } from "~/features/messaging/spaces";
import { canAssignRoles, canRemove } from "./permissions";

/**
 * What tapping a member of `space` does: a choice of their profile, their
 * Roles (`manageRoles`), and removing them (`removeMembers`), each only for
 * people ranked below you; with neither, their profile.
 */
export function useMemberPress(
  space: Space,
  openProfile: (accountId: string) => void,
) {
  const router = useRouter();
  const { address: account } = useAccount();
  const { removeMember } = useSpaceActions();
  const roles = useSpaceRoles(space.spaceId);
  const profileOf = useProfiles(
    space.members.map((member) => member.accountId),
  );

  function confirmRemove(accountId: string) {
    const name = profileOf(accountId).displayName;
    Alert.alert(`Remove ${name} from ${space.name}?`, undefined, [
      { style: "cancel", text: "Cancel" },
      {
        onPress: () =>
          void removeMember
            .mutateAsync({ accountId, spaceId: space.spaceId })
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

  function openRoles(accountId: string) {
    router.push({
      params: { account, accountId, spaceId: space.spaceId },
      pathname: "/spaces/[spaceId]/member-roles",
    });
  }

  function onMemberPress(member: Space["members"][number]) {
    const { accountId } = member;
    const assigns = canAssignRoles(space, member, roles);
    const removes = canRemove(space, member, roles);
    if (!assigns && !removes) {
      openProfile(accountId);
      return;
    }
    showActionSheet(
      [
        { label: "View Profile", onPress: () => openProfile(accountId) },
        ...(assigns
          ? [{ label: "Roles", onPress: () => openRoles(accountId) }]
          : []),
        ...(removes
          ? [
              {
                destructive: true,
                label: "Remove from Space",
                onPress: () => confirmRemove(accountId),
              },
            ]
          : []),
      ],
      profileOf(accountId).displayName,
    );
  }

  return onMemberPress;
}
