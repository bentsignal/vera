import assert from "node:assert/strict";
import test from "node:test";

import { createdId } from "./naming.ts";
import { setOwnerOnlyAdmin } from "./spaceAdmins.ts";
import { space as readSpace } from "./spaceQueries.ts";
import {
  ADMIN,
  LEO,
  MAYA,
  MOD,
  OWNER,
  setup,
  uuid,
} from "./spaceRoles.testing.ts";
import {
  createSpaceRole,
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

void test("a space can keep giving out Administrator to its owner", async () => {
  const { admin, ctx, spaceId } = await setup();
  await setSpaceMemberRole(ctx, OWNER, {
    accountId: ADMIN,
    on: true,
    roleId: admin,
    spaceId,
  });
  const { roleId: hosts } = await createSpaceRole(ctx, OWNER, {
    admin: true,
    name: "Hosts",
    permissions: [],
    roleId: createdId("role", OWNER, uuid(110)),
    spaceId,
  });
  const { roleId: helpers } = await createSpaceRole(ctx, ADMIN, {
    name: "Helpers",
    permissions: [],
    roleId: createdId("role", ADMIN, uuid(111)),
    spaceId,
  });
  // By default any Administrator may.
  assert.equal((await seen(ctx, ADMIN, spaceId)).ownerOnlyAdmin, false);
  await setSpaceMemberRole(ctx, ADMIN, {
    accountId: MAYA,
    on: true,
    roleId: hosts,
    spaceId,
  });

  // Only the owner decides.
  await assert.rejects(
    setOwnerOnlyAdmin(ctx, ADMIN, { on: true, spaceId }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await setOwnerOnlyAdmin(ctx, OWNER, { on: true, spaceId });
  assert.equal((await seen(ctx, MOD, spaceId)).ownerOnlyAdmin, true);

  // Then Administrators can't give it, make a role one, or turn it on.
  await assert.rejects(
    setSpaceMemberRole(ctx, ADMIN, {
      accountId: LEO,
      on: true,
      roleId: hosts,
      spaceId,
    }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await assert.rejects(
    createSpaceRole(ctx, ADMIN, {
      admin: true,
      name: "Bosses",
      permissions: [],
      spaceId,
    }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await assert.rejects(
    updateSpaceRole(ctx, ADMIN, { admin: true, roleId: helpers }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  // Other roles, taking one away, and turning it off still work.
  await setSpaceMemberRole(ctx, ADMIN, {
    accountId: LEO,
    on: true,
    roleId: helpers,
    spaceId,
  });
  await setSpaceMemberRole(ctx, ADMIN, {
    accountId: MAYA,
    on: false,
    roleId: hosts,
    spaceId,
  });
  await updateSpaceRole(ctx, ADMIN, {
    admin: false,
    permissions: [],
    roleId: hosts,
  });
  // The owner still can.
  await updateSpaceRole(ctx, OWNER, { admin: true, roleId: helpers });

  await setOwnerOnlyAdmin(ctx, OWNER, { on: false, spaceId });
  await updateSpaceRole(ctx, ADMIN, { admin: true, roleId: hosts });
});
