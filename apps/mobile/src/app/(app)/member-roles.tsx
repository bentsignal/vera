import type { Space } from "@decentralized-convex/messages";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FieldGroup, Text } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { NavigationRow } from "~/components/navigation-row";
import { OptimisticSwitch } from "~/components/optimistic-switch";
import { useAccount } from "~/features/messaging/account";
import { useProfile } from "~/features/messaging/profiles";
import { useSpaceRoleActions } from "~/features/messaging/space-roles";
import { useSpaceMembers, useSpaceRoleList } from "~/features/messaging/spaces";
import { canGiveRole, rankOf } from "~/features/spaces/permissions";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { secondaryTextStyle } from "~/lib/colors";

/**
 * Someone's roles in a space: each one ranked below yours, on or off.
 * Roles you can't give show only while they hold them, to take away.
 * With none to show, it says so and links to the space's Roles.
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
  const { isLoading, roles } = useSpaceRoleList(space.spaceId);
  const { members } = useSpaceMembers(space);
  const { setMemberRole } = useSpaceRoleActions();
  if (isLoading) return null;
  const member = members.find((item) => item.accountId === accountId);
  const held = new Set(member?.roleIds ?? []);
  const mine = rankOf(space, roles);
  const shown = roles.filter(
    (role) =>
      role.position > mine &&
      (held.has(role.roleId) || canGiveRole(space, role, roles)),
  );
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsNavigationBar>
        <FieldGroup.Section title={displayName}>
          {shown.length === 0 && (
            <Text textStyle={secondaryTextStyle}>
              {roles.length === 0
                ? "This space has no roles yet."
                : "No roles you can give."}
            </Text>
          )}
          {shown.map((role) => (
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
        {shown.length === 0 && <RolesLink spaceId={space.spaceId} />}
      </FieldList>
    </NativeHost>
  );
}

/** The space's Roles, to make one. */
function RolesLink({ spaceId }: { spaceId: string }) {
  const router = useRouter();
  const { address: account } = useAccount();
  return (
    <FieldGroup.Section>
      <NavigationRow
        icon={{
          android: "shield_person",
          ios: "person.badge.shield.checkmark",
        }}
        label="Roles"
        onPress={() =>
          router.push({
            params: { account, spaceId },
            pathname: "/space-roles",
          })
        }
      />
    </FieldGroup.Section>
  );
}
