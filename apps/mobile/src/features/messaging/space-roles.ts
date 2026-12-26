import type {
  Space,
  SpaceMember,
  SpaceRoleInfo,
} from "@decentralized-convex/messages";
import type { PdsOptimisticLocalStore } from "@decentralized-convex/tanstack-query";
import { useMutation } from "@tanstack/react-query";
import {
  DEFAULT_EVERYONE_PERMISSIONS,
  SPACE_PERMISSIONS,
} from "@decentralized-convex/messages";
import { pdsMutation } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import { useAccount } from "./account";
import { updateSpace } from "./space-cache";

// A space's roles, and who has them, each change shown at once.

type Store = PdsOptimisticLocalStore;

/** The space a cached role is in. */
function spaceOfRole(store: Store, roleId: string) {
  for (const { args, value } of store.getAllQueries(pds.messages.spaceRoles)) {
    if (value?.roles.some((role) => role.roleId === roleId) === true) {
      return args.spaceId;
    }
  }
  return undefined;
}

/** What `space` lets its owner, or a member with `roleIds`, do. */
export function permissionsOf(
  space: Pick<Space, "everyonePermissions" | "role">,
  roleIds: readonly string[],
  roles: readonly SpaceRoleInfo[],
) {
  if (space.role === "owner") return [...SPACE_PERMISSIONS];
  const held = new Set(roleIds);
  const granted = new Set<string>(
    space.everyonePermissions ?? DEFAULT_EVERYONE_PERMISSIONS,
  );
  for (const role of roles) {
    if (!held.has(role.roleId)) continue;
    for (const permission of role.admin ? SPACE_PERMISSIONS : role.permissions)
      granted.add(permission);
  }
  return SPACE_PERMISSIONS.filter((permission) => granted.has(permission));
}

/**
 * Changes a space's roles in the cache, then what the caller may do
 * there, which follows from them.
 */
function changeRoles(
  store: Store,
  spaceId: string,
  change: (roles: readonly SpaceRoleInfo[]) => SpaceRoleInfo[],
) {
  const request = pds.messages.spaceRoles({ spaceId });
  const value = store.getQuery(request);
  if (value == null) return;
  const roles = change(value.roles).map((role, position) => ({
    ...role,
    position,
  }));
  store.setQuery(request, { roles });
  updateSpace(store, spaceId, (space) => ({
    ...space,
    permissions: permissionsOf(space, space.roleIds ?? [], roles),
  }));
}

function showCreate(
  store: Store,
  args: {
    admin?: boolean;
    color?: string;
    name: string;
    permissions: string[];
    roleId?: string;
    spaceId: string;
  },
) {
  const { roleId } = args;
  if (roleId === undefined) return;
  changeRoles(store, args.spaceId, (roles) => [
    ...roles.filter((role) => role.roleId !== roleId),
    {
      admin: args.admin === true,
      ...(args.color === undefined ? {} : { color: args.color }),
      name: args.name.trim(),
      permissions: args.permissions,
      position: roles.length,
      roleId,
    },
  ]);
}

function showUpdate(
  store: Store,
  args: {
    admin?: boolean;
    color?: string | null;
    name?: string;
    permissions?: string[];
    position?: number;
    roleId: string;
  },
) {
  const spaceId = spaceOfRole(store, args.roleId);
  if (spaceId === undefined) return;
  changeRoles(store, spaceId, (roles) => {
    const changed = roles.map((role) =>
      role.roleId === args.roleId
        ? {
            ...role,
            ...(args.admin === undefined ? {} : { admin: args.admin }),
            ...(args.color === undefined
              ? {}
              : { color: args.color ?? undefined }),
            ...(args.name === undefined ? {} : { name: args.name.trim() }),
            ...(args.permissions === undefined
              ? {}
              : { permissions: args.permissions }),
          }
        : role,
    );
    if (args.position === undefined) return changed;
    const moving = changed.find((role) => role.roleId === args.roleId);
    const rest = changed.filter((role) => role.roleId !== args.roleId);
    if (moving === undefined) return changed;
    return [
      ...rest.slice(0, args.position),
      moving,
      ...rest.slice(args.position),
    ];
  });
}

function showDelete(store: Store, args: { roleId: string }) {
  const spaceId = spaceOfRole(store, args.roleId);
  if (spaceId === undefined) return;
  changeRoles(store, spaceId, (roles) =>
    roles.filter((role) => role.roleId !== args.roleId),
  );
}

function toggled(member: SpaceMember, roleId: string, on: boolean) {
  const others = (member.roleIds ?? []).filter((id) => id !== roleId);
  return { ...member, roleIds: on ? [...others, roleId] : others };
}

function showMemberRole(self: string) {
  return (
    store: Store,
    args: { accountId: string; on: boolean; roleId: string; spaceId: string },
  ) => {
    const { accountId, on, roleId, spaceId } = args;
    function change(member: SpaceMember) {
      return member.accountId === accountId
        ? toggled(member, roleId, on)
        : member;
    }
    const roles =
      store.getQuery(pds.messages.spaceRoles({ spaceId }))?.roles ?? [];
    updateSpace(store, spaceId, (space) => {
      if (accountId !== self) {
        return { ...space, members: space.members.map(change) };
      }
      const { roleIds } = toggled(
        { accountId, role: space.role, roleIds: space.roleIds },
        roleId,
        on,
      );
      return {
        ...space,
        members: space.members.map(change),
        permissions: permissionsOf(space, roleIds, roles),
        roleIds,
      };
    });
    for (const { args: page, request, value } of store.getAllQueries(
      pds.messages.spaceMembers,
    )) {
      if (value == null || page.spaceId !== spaceId) continue;
      store.setQuery(request, { ...value, members: value.members.map(change) });
    }
  };
}

function showEveryone(
  store: Store,
  args: { permissions: string[]; spaceId: string },
) {
  const roles =
    store.getQuery(pds.messages.spaceRoles({ spaceId: args.spaceId }))?.roles ??
    [];
  updateSpace(store, args.spaceId, (space) => {
    const changed = { ...space, everyonePermissions: args.permissions };
    return {
      ...changed,
      permissions: permissionsOf(changed, space.roleIds ?? [], roles),
    };
  });
}

function showOwnerOnlyAdmin(
  store: Store,
  args: { on: boolean; spaceId: string },
) {
  updateSpace(store, args.spaceId, (space) => ({
    ...space,
    ownerOnlyAdmin: args.on,
  }));
}

/** Changing a space's roles as the scoped account. */
export function useSpaceRoleActions() {
  const { address: session } = useAccount();
  return {
    createRole: useMutation(
      pdsMutation({
        mutation: pds.messages.createSpaceRole,
        optimisticUpdate: showCreate,
        session,
      }),
    ),
    deleteRole: useMutation(
      pdsMutation({
        mutation: pds.messages.deleteSpaceRole,
        optimisticUpdate: showDelete,
        session,
      }),
    ),
    setEveryone: useMutation(
      pdsMutation({
        mutation: pds.messages.setEveryonePermissions,
        optimisticUpdate: showEveryone,
        session,
      }),
    ),
    setOwnerOnlyAdmin: useMutation(
      pdsMutation({
        mutation: pds.messages.setOwnerOnlyAdmin,
        optimisticUpdate: showOwnerOnlyAdmin,
        session,
      }),
    ),
    setMemberRole: useMutation(
      pdsMutation({
        mutation: pds.messages.setSpaceMemberRole,
        optimisticUpdate: showMemberRole(session),
        session,
      }),
    ),
    updateRole: useMutation(
      pdsMutation({
        mutation: pds.messages.updateSpaceRole,
        optimisticUpdate: showUpdate,
        session,
      }),
    ),
  };
}
