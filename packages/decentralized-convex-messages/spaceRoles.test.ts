import assert from "node:assert/strict";
import test from "node:test";

import { createdId } from "./naming.ts";
import { SPACE_PERMISSIONS } from "./protocol.ts";
import { space as readSpace } from "./spaceQueries.ts";
import {
  giveRole,
  LEO,
  MAYA,
  MOD,
  OWNER,
  setup,
  uuid,
} from "./spaceRoles.testing.ts";
import {
  createSpaceRole,
  deleteSpaceRole,
  listSpaceRoles,
  setEveryonePermissions,
  setSpaceMemberRole,
  updateSpaceRole,
} from "./spaceRoles.ts";

type Context = Awaited<ReturnType<typeof setup>>["ctx"];

/** The space as `accountId` sees it; they must be in it. */
async function seen(ctx: Context, accountId: string, spaceId: string) {
  const found = await readSpace(ctx, accountId, spaceId);
  assert.ok(found);
  return found;
}

void test("role managers reach only roles below theirs, granting what they have", async () => {
  const { ctx, spaceId } = await setup();
  const managers = await giveRole(
    ctx,
    spaceId,
    MOD,
    "Managers",
    ["manageRoles", "invite"],
    60,
  );
  // Ranked at the bottom, below Admin and Managers.
  const { roleId: helpers } = await createSpaceRole(ctx, MOD, {
    name: "Helpers",
    permissions: ["invite"],
    roleId: createdId("role", MOD, uuid(61)),
    spaceId,
  });
  await assert.rejects(
    createSpaceRole(ctx, MOD, {
      name: "Sneaky",
      permissions: ["manageChannels"],
      spaceId,
    }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await assert.rejects(
    createSpaceRole(ctx, MOD, {
      admin: true,
      name: "Sneaky",
      permissions: [],
      spaceId,
    }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  // Their own role and the Admin role are out of reach.
  await assert.rejects(
    updateSpaceRole(ctx, MOD, { name: "Bosses", roleId: managers }),
    /SPACE_ROLE_RANKS_ABOVE/,
  );
  await assert.rejects(
    setSpaceMemberRole(ctx, MOD, {
      accountId: MAYA,
      on: true,
      roleId: managers,
      spaceId,
    }),
    /SPACE_ROLE_RANKS_ABOVE/,
  );
  // Nor can a role move up to or above theirs.
  await assert.rejects(
    updateSpaceRole(ctx, MOD, { position: 1, roleId: helpers }),
    /SPACE_ROLE_RANKS_ABOVE/,
  );
  await setSpaceMemberRole(ctx, MOD, {
    accountId: MAYA,
    on: true,
    roleId: helpers,
    spaceId,
  });
  await updateSpaceRole(ctx, MOD, { name: "Hosts", roleId: helpers });
  // Everyone's permissions change only where they hold them.
  await assert.rejects(
    setEveryonePermissions(ctx, MOD, {
      permissions: ["invite", "addEmoji", "manageEmoji"],
      spaceId,
    }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await setEveryonePermissions(ctx, MOD, {
    permissions: ["addEmoji"],
    spaceId,
  });
  // The owner moves roles anywhere; positions stay 0, 1, 2.
  await updateSpaceRole(ctx, OWNER, { position: 0, roleId: helpers });
  const order = (await listSpaceRoles(ctx, OWNER, spaceId))?.roles;
  assert.deepEqual(
    order?.map(({ name, position }) => [name, position]),
    [
      ["Hosts", 0],
      ["Admin", 1],
      ["Managers", 2],
    ],
  );
});

void test("the Administrator switch grants everything", async () => {
  const { ctx, spaceId } = await setup();
  const roleId = await giveRole(ctx, spaceId, MOD, "Mods", ["invite"], 70);
  await updateSpaceRole(ctx, OWNER, { admin: true, roleId });
  assert.deepEqual((await seen(ctx, MOD, spaceId)).permissions, [
    ...SPACE_PERMISSIONS,
  ]);
  await updateSpaceRole(ctx, OWNER, { admin: false, permissions: [], roleId });
  assert.deepEqual((await seen(ctx, MOD, spaceId)).permissions, [
    "invite",
    "addEmoji",
  ]);
});

void test("deleting a role takes away what it gave at once", async () => {
  const { ctx, scheduled, spaceId } = await setup();
  const roleId = await giveRole(
    ctx,
    spaceId,
    MOD,
    "Builders",
    ["manageChannels"],
    80,
  );
  await deleteSpaceRole(ctx, OWNER, { roleId });
  const mods = await seen(ctx, MOD, spaceId);
  assert.equal(mods.permissions?.includes("manageChannels"), false);
  assert.equal(mods.roleIds, undefined);
  assert.ok(
    scheduled().some(
      ({ args }) =>
        typeof args === "object" &&
        args !== null &&
        Reflect.get(args, "roleId") === roleId,
    ),
  );
  assert.deepEqual(
    (await listSpaceRoles(ctx, OWNER, spaceId))?.roles.map(
      ({ position }) => position,
    ),
    [0],
  );
});

void test("a role's color is set, changed, and cleared", async () => {
  const { ctx, spaceId } = await setup();
  const { roleId } = await createSpaceRole(ctx, OWNER, {
    color: "#ff9500",
    name: "Artists",
    permissions: [],
    roleId: createdId("role", OWNER, uuid(80)),
    spaceId,
  });
  async function color() {
    const listed = await listSpaceRoles(ctx, OWNER, spaceId);
    return listed?.roles.find((role) => role.roleId === roleId)?.color;
  }
  assert.equal(await color(), "#FF9500");
  // Other changes leave it alone.
  await updateSpaceRole(ctx, OWNER, { name: "Painters", roleId });
  assert.equal(await color(), "#FF9500");
  await assert.rejects(
    updateSpaceRole(ctx, OWNER, { color: "red", roleId }),
    /INVALID_COLOR/,
  );
  await updateSpaceRole(ctx, OWNER, { color: null, roleId });
  assert.equal(await color(), undefined);
});

void test("a role's position must be a number in the order", async () => {
  const { ctx, spaceId } = await setup();
  await giveRole(ctx, spaceId, MOD, "Managers", ["manageRoles"], 90);
  const { roleId } = await createSpaceRole(ctx, MOD, {
    name: "Helpers",
    permissions: [],
    roleId: createdId("role", MOD, uuid(91)),
    spaceId,
  });
  for (const position of [Number.NaN, Infinity, -Infinity]) {
    await assert.rejects(
      updateSpaceRole(ctx, MOD, { position, roleId }),
      /INVALID_POSITION/,
    );
  }
  assert.deepEqual(
    (await listSpaceRoles(ctx, OWNER, spaceId))?.roles.map(({ name }) => name),
    ["Admin", "Managers", "Helpers"],
  );
});

void test("roles go only to people ranked below, and only with what the giver has", async () => {
  const { ctx, spaceId } = await setup();
  await giveRole(ctx, spaceId, MOD, "Managers", ["manageRoles"], 100);
  // Ranked below Managers, but grants what Managers doesn't.
  const { roleId: builders } = await createSpaceRole(ctx, OWNER, {
    name: "Builders",
    permissions: ["manageChannels"],
    roleId: createdId("role", OWNER, uuid(101)),
    spaceId,
  });
  const { roleId: helpers } = await createSpaceRole(ctx, MOD, {
    name: "Helpers",
    permissions: [],
    roleId: createdId("role", MOD, uuid(102)),
    spaceId,
  });
  await assert.rejects(
    setSpaceMemberRole(ctx, MOD, {
      accountId: MAYA,
      on: true,
      roleId: builders,
      spaceId,
    }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  // Not to themselves, the owner, or anyone ranked above them.
  await giveRole(ctx, spaceId, LEO, "Peers", [], 103);
  for (const accountId of [MOD, OWNER]) {
    await assert.rejects(
      setSpaceMemberRole(ctx, MOD, {
        accountId,
        on: true,
        roleId: helpers,
        spaceId,
      }),
      /SPACE_MEMBER_RANKS_ABOVE/,
    );
  }
  const { roleId: peers } = (
    await listSpaceRoles(ctx, OWNER, spaceId)
  )?.roles.find(({ name }) => name === "Peers") ?? { roleId: "" };
  await updateSpaceRole(ctx, OWNER, { position: 1, roleId: peers });
  await assert.rejects(
    setSpaceMemberRole(ctx, MOD, {
      accountId: LEO,
      on: true,
      roleId: helpers,
      spaceId,
    }),
    /SPACE_MEMBER_RANKS_ABOVE/,
  );
  // Someone below them is fine, either way.
  await setSpaceMemberRole(ctx, MOD, {
    accountId: MAYA,
    on: true,
    roleId: helpers,
    spaceId,
  });
  await setSpaceMemberRole(ctx, MOD, {
    accountId: MAYA,
    on: false,
    roleId: helpers,
    spaceId,
  });
});
