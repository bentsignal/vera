import type { Space, SpaceMember } from "@decentralized-convex/messages";

import { showActionSheet } from "~/components/action-sheet";
import { useProfiles } from "~/features/messaging/profiles";
import { useMemberActions } from "./member-actions";

/**
 * What tapping a member of `space` does: a choice of their profile, their
 * Roles, and removing them; when you may do neither, their profile.
 */
export function useMemberPress(
  space: Space,
  openProfile: (accountId: string) => void,
) {
  const actionsFor = useMemberActions(space);
  const profileOf = useProfiles(
    space.members.map((member) => member.accountId),
  );

  return (member: SpaceMember) => {
    const { accountId } = member;
    const { displayName } = profileOf(accountId);
    const { openRoles, remove } = actionsFor(member, displayName);
    if (openRoles === undefined && remove === undefined) {
      openProfile(accountId);
      return;
    }
    showActionSheet(
      [
        { label: "View Profile", onPress: () => openProfile(accountId) },
        ...(openRoles ? [{ label: "Roles", onPress: openRoles }] : []),
        ...(remove
          ? [{ destructive: true, label: "Remove from Space", onPress: remove }]
          : []),
      ],
      displayName,
    );
  };
}
