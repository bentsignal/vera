import type { Space } from "@decentralized-convex/messages";
import { Alert } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { FieldGroup } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { OptimisticSwitch } from "~/components/optimistic-switch";
import { useProfile } from "~/features/messaging/profiles";
import { useSpaceRoleActions } from "~/features/messaging/space-roles";
import { useSpaceMembers, useSpaceRoles } from "~/features/messaging/spaces";
import { canGiveRole, rankOf } from "~/features/spaces/permissions";
import { SpaceSubpage } from "~/features/spaces/space-subpage";

/**
 * Someone's roles in a space: each one ranked below yours, on or off.
 * Roles you can't give show only while they hold them, to take away.
 */
export default function MemberRolesScreen() {
  const { accountId } = useLocalSearchParams<{ accountId: string }>();
  return (
    <SpaceSubpage title="Roles">
      {(space) => <MemberRoles accountId={accountId} space={space} />}
    </SpaceSubpage>
  );
}

function MemberRoles({
  accountId,
  space,
}: {
  accountId: string;
  space: Space;
}) {
  const { displayName } = useProfile(accountId);
  const roles = useSpaceRoles(space.spaceId);
  const { members } = useSpaceMembers(space);
  const { setMemberRole } = useSpaceRoleActions();
  const member = members.find((item) => item.accountId === accountId);
  const held = new Set(member?.roleIds ?? []);
  const mine = rankOf(space, roles);
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsNavigationBar>
        <FieldGroup.Section title={displayName}>
          {roles
            .filter(
              (role) =>
                role.position > mine &&
                (held.has(role.roleId) || canGiveRole(space, role, roles)),
            )
            .map((role) => (
              <OptimisticSwitch
                key={role.roleId}
                label={role.name}
                value={held.has(role.roleId)}
                onChange={(on) =>
                  setMemberRole
                    .mutateAsync({
                      accountId,
                      on,
                      roleId: role.roleId,
                      spaceId: space.spaceId,
                    })
                    .catch((error: unknown) => {
                      Alert.alert("Couldn't Change Roles", "Try again.");
                      throw error;
                    })
                }
              />
            ))}
        </FieldGroup.Section>
      </FieldList>
    </NativeHost>
  );
}
