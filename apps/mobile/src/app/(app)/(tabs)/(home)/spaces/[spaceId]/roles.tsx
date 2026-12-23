import type { Space } from "@decentralized-convex/messages";
import { Alert, Platform } from "react-native";
import { Stack, useRouter } from "expo-router";
import Add from "@expo/material-symbols/add.xml";
import { FieldGroup } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { NavigationRow } from "~/components/navigation-row";
import { useAccount } from "~/features/messaging/account";
import { newId } from "~/features/messaging/optimistic";
import { useSpaceRoleActions } from "~/features/messaging/space-roles";
import { memberCount, useSpaceRoles } from "~/features/messaging/spaces";
import { EVERYONE } from "~/features/spaces/permission-labels";
import {
  nextRoleColor,
  PLAIN_ROLE,
  roleIcon,
} from "~/features/spaces/role-look";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { firstSection } from "~/lib/ui-modifiers";

/** How many have a role; nothing while the count isn't known to be any. */
function holders(space: Space, roleId: string) {
  const count = space.members.filter(
    (member) => member.roleIds?.includes(roleId) === true,
  ).length;
  const more = space.moreMembers === true;
  return count === 0 && more ? undefined : memberCount(count, more);
}

/** Everyone, then the space's roles in rank order; New Role in the header. */
export default function RolesScreen() {
  return (
    <SpaceSubpage title="Roles">
      {(space) => <Roles space={space} />}
    </SpaceSubpage>
  );
}

function Roles({ space }: { space: Space }) {
  const router = useRouter();
  const { address: account } = useAccount();
  const roles = useSpaceRoles(space.spaceId);
  const { createRole } = useSpaceRoleActions();
  const { spaceId } = space;

  function open(roleId: string) {
    router.push({
      params: { account, roleId, spaceId },
      pathname: "/spaces/[spaceId]/role",
    });
  }

  /** Makes a role ranked last, and opens it to name and set up. */
  function add() {
    const roleId = newId("role", account);
    void createRole
      .mutateAsync({
        color: nextRoleColor(roles),
        name: "New Role",
        permissions: [],
        roleId,
        spaceId,
      })
      .catch(() =>
        Alert.alert("Couldn't Create Role", "Try again in a moment."),
      );
    open(roleId);
  }

  return (
    <>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={Platform.OS === "ios" ? "plus" : Add}
          accessibilityLabel="New Role"
          onPress={add}
        />
      </Stack.Toolbar>
      <NativeHost style={{ flex: 1 }}>
        <FieldList clearsTabBar>
          <FieldGroup.Section modifiers={firstSection}>
            <NavigationRow
              icon={{ android: "groups", ios: "person.3" }}
              label="Everyone"
              value={memberCount(
                space.members.length,
                space.moreMembers === true,
              )}
              onPress={() => open(EVERYONE)}
            />
          </FieldGroup.Section>
          {roles.length > 0 && (
            <FieldGroup.Section>
              {roles.map((role) => (
                <NavigationRow
                  key={role.roleId}
                  color={role.color ?? PLAIN_ROLE}
                  icon={roleIcon(role)}
                  label={role.name}
                  value={holders(space, role.roleId)}
                  onPress={() => open(role.roleId)}
                />
              ))}
            </FieldGroup.Section>
          )}
        </FieldList>
      </NativeHost>
    </>
  );
}
