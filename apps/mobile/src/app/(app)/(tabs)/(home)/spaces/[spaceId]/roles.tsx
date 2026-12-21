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
import { useSpaceRoles } from "~/features/messaging/spaces";
import { EVERYONE } from "~/features/spaces/permission-labels";
import { SpaceSubpage } from "~/features/spaces/space-subpage";

const ROLE_ICON = {
  android: "shield_person",
  ios: "person.badge.shield.checkmark",
} as const;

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
      .mutateAsync({ name: "New Role", permissions: [], roleId, spaceId })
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
          <FieldGroup.Section>
            <NavigationRow
              icon={{ android: "groups", ios: "person.3" }}
              label="Everyone"
              onPress={() => open(EVERYONE)}
            />
          </FieldGroup.Section>
          {roles.length > 0 && (
            <FieldGroup.Section>
              {roles.map((role) => (
                <NavigationRow
                  key={role.roleId}
                  icon={ROLE_ICON}
                  label={role.name}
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
