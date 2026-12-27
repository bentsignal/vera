import type {
  Space,
  SpacePermission,
  SpaceRoleInfo,
} from "@decentralized-convex/messages";
import { useRef } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  DEFAULT_EVERYONE_PERMISSIONS,
  SPACE_PERMISSIONS,
} from "@decentralized-convex/messages";
import { FieldGroup, Text } from "@expo/ui";

import { Carousel, ColorChoice } from "~/components/carousel";
import { FieldList } from "~/components/field-list";
import { ListItem } from "~/components/list-item";
import { NativeHost } from "~/components/native-host";
import { OptimisticSwitch } from "~/components/optimistic-switch";
import { TextInput } from "~/components/text-input";
import { useSpaceRoleActions } from "~/features/messaging/space-roles";
import { useSpaceRoles } from "~/features/messaging/spaces";
import {
  EVERYONE,
  PERMISSION_GROUPS,
  PERMISSION_LABELS,
} from "~/features/spaces/permission-labels";
import { canGiveAdmin, isAdmin } from "~/features/spaces/permissions";
import { ROLE_COLORS } from "~/features/spaces/role-look";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { nativeColors } from "~/lib/colors";

/** A failed change rolls its switch back, and says so. */
function reported<T>(change: Promise<T>) {
  return change.catch((error: unknown) => {
    Alert.alert("Couldn't Change Role", "Try again in a moment.");
    throw error;
  });
}

/**
 * One role: its name, color, the Administrator switch (every permission, later
 * ones too), its permissions, and Delete. For Everyone, only the
 * permissions everyone in the space has. `inTab` when in Home's stack.
 */
export function RoleScreen({ inTab = false }: { inTab?: boolean }) {
  const { roleId } = useLocalSearchParams<{ roleId: string }>();
  const roles = useRoleList();
  const role = roles.find((item) => item.roleId === roleId);
  const title = roleId === EVERYONE ? "Everyone" : (role?.name ?? "");
  return (
    <SpaceSubpage title={title}>
      {(space) =>
        roleId === EVERYONE ? (
          <Everyone inTab={inTab} space={space} />
        ) : (
          <Role inTab={inTab} roleId={roleId} space={space} />
        )
      }
    </SpaceSubpage>
  );
}

function useRoleList() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  return useSpaceRoles(spaceId);
}

function Everyone({ inTab, space }: { inTab: boolean; space: Space }) {
  const { setEveryone } = useSpaceRoleActions();
  const granted = space.everyonePermissions ?? DEFAULT_EVERYONE_PERMISSIONS;
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsNavigationBar clearsTabBar={inTab}>
        <PermissionSwitches
          has={(permission) => granted.includes(permission)}
          onChange={(permission, on) =>
            reported(
              setEveryone.mutateAsync({
                permissions: toggle(granted, permission, on),
                spaceId: space.spaceId,
              }),
            )
          }
        />
      </FieldList>
    </NativeHost>
  );
}

/** `permissions` with `permission` turned on or off, in their order. */
function toggle(
  permissions: readonly string[],
  permission: SpacePermission,
  on: boolean,
) {
  return SPACE_PERMISSIONS.filter((item) =>
    item === permission ? on : permissions.includes(item),
  );
}

function PermissionSwitches({
  has,
  onChange,
}: {
  has: (permission: SpacePermission) => boolean;
  onChange: (permission: SpacePermission, on: boolean) => Promise<unknown>;
}) {
  return PERMISSION_GROUPS.map(({ permissions, title }) => (
    <FieldGroup.Section key={title} title={title}>
      {permissions.map((permission) => (
        <OptimisticSwitch
          key={permission}
          label={PERMISSION_LABELS[permission]}
          value={has(permission)}
          onChange={(on) => onChange(permission, on)}
        />
      ))}
    </FieldGroup.Section>
  ));
}

/** The role's color; tapping the one it has clears it. */
function ColorSection({
  color,
  onChange,
}: {
  color: string | undefined;
  onChange: (color: string | null) => void;
}) {
  return (
    <FieldGroup.Section title="Color">
      <Carousel>
        {ROLE_COLORS.map(({ name, value }) => (
          <ColorChoice
            key={value}
            color={value}
            name={name}
            selected={value === color}
            onPress={() => onChange(value === color ? null : value)}
          />
        ))}
      </Carousel>
    </FieldGroup.Section>
  );
}

/**
 * Turns every permission on, later ones too. Turning it on needs you to
 * be able to give out Administrator; turning it off, to be one.
 */
function AdministratorSwitch({
  role,
  space,
}: {
  role: SpaceRoleInfo;
  space: Space;
}) {
  const roles = useSpaceRoles(space.spaceId);
  const { updateRole } = useSpaceRoleActions();
  return (
    <FieldGroup.Section>
      <OptimisticSwitch
        disabled={
          role.admin ? !isAdmin(space, roles) : !canGiveAdmin(space, roles)
        }
        label="Administrator"
        value={role.admin}
        onChange={(on) =>
          reported(
            updateRole.mutateAsync({
              admin: on,
              permissions: on ? [...SPACE_PERMISSIONS] : [],
              roleId: role.roleId,
            }),
          )
        }
      />
    </FieldGroup.Section>
  );
}

function Role({
  inTab,
  roleId,
  space,
}: {
  inTab: boolean;
  roleId: string;
  space: Space;
}) {
  const router = useRouter();
  const roles = useSpaceRoles(space.spaceId);
  const role = roles.find((item) => item.roleId === roleId);
  const { deleteRole, updateRole } = useSpaceRoleActions();
  // The name as typed, saved when the field is left or submitted.
  const typed = useRef<string>(undefined);
  if (role === undefined) return null;
  const { admin } = role;

  function rename() {
    const name = typed.current?.trim() ?? "";
    if (name.length === 0 || name === role?.name) return;
    void updateRole
      .mutateAsync({ name, roleId })
      .catch(() =>
        Alert.alert("Couldn't Rename Role", "Try again in a moment."),
      );
  }

  function confirmDelete(current: SpaceRoleInfo) {
    Alert.alert(`Delete ${current.name}?`, undefined, [
      { style: "cancel", text: "Cancel" },
      {
        onPress: () => {
          void deleteRole
            .mutateAsync({ roleId })
            .catch(() =>
              Alert.alert("Couldn't Delete Role", "Try again in a moment."),
            );
          router.back();
        },
        style: "destructive",
        text: "Delete",
      },
    ]);
  }

  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsNavigationBar clearsTabBar={inTab}>
        <FieldGroup.Section title="Name">
          <TextInput
            defaultValue={role.name}
            placeholder="Role Name"
            onChangeText={(text) => {
              typed.current = text;
            }}
            onBlur={rename}
            onSubmitEditing={rename}
          />
        </FieldGroup.Section>
        <ColorSection
          color={role.color}
          onChange={(color) =>
            void updateRole
              .mutateAsync({ color, roleId })
              .catch(() =>
                Alert.alert("Couldn't Change Role", "Try again in a moment."),
              )
          }
        />
        <AdministratorSwitch role={role} space={space} />
        <PermissionSwitches
          has={(permission) => admin || role.permissions.includes(permission)}
          onChange={(permission, on) =>
            reported(
              updateRole.mutateAsync({
                // Turning one off takes the role off Administrator.
                ...(admin && !on ? { admin: false } : {}),
                permissions: toggle(
                  admin ? SPACE_PERMISSIONS : role.permissions,
                  permission,
                  on,
                ),
                roleId,
              }),
            )
          }
        />
        <FieldGroup.Section>
          <ListItem onPress={() => confirmDelete(role)}>
            <Text textStyle={{ color: nativeColors.destructive }}>
              Delete Role
            </Text>
          </ListItem>
        </FieldGroup.Section>
      </FieldList>
    </NativeHost>
  );
}
