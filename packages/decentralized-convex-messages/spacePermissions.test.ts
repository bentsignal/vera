import assert from "node:assert/strict";
import test from "node:test";

import { addCustomEmoji, removeCustomEmoji } from "./customEmoji.ts";
import { customEmojiId } from "./customEmojiNames.ts";
import {
  acceptSpaceInvite,
  createSpaceInviteLink,
  inviteToSpace,
  joinSpaceWithLink,
  revokeSpaceInviteLink,
  setSpaceInviteLinkExpiry,
  spaceInviteLinkPreview,
  spaceInviteLinks,
} from "./invites.ts";
import { createdId } from "./naming.ts";
import { SPACE_PERMISSIONS } from "./protocol.ts";
import { space as readSpace, spaceMembers } from "./spaceQueries.ts";
import {
  ADMIN,
  giveRole,
  LEO,
  MAYA,
  MOD,
  OWNER,
  setup,
  URL,
  uuid,
} from "./spaceRoles.testing.ts";
import {
  listSpaceRoles,
  setEveryonePermissions,
  setSpaceMemberRole,
} from "./spaceRoles.ts";
import { createChannel, removeSpaceMember, renameSpace } from "./spaces.ts";

type Context = Awaited<ReturnType<typeof setup>>["ctx"];

/** The space as `accountId` sees it; they must be in it. */
async function seen(ctx: Context, accountId: string, spaceId: string) {
  const found = await readSpace(ctx, accountId, spaceId);
  assert.ok(found);
  return found;
}

void test("a new space starts with an Admin role nobody has", async () => {
  const { ctx, spaceId } = await setup();
  const roles = await listSpaceRoles(ctx, OWNER, spaceId);
  assert.deepEqual(
    roles?.roles.map(({ admin, name, permissions, position }) => ({
      admin,
      name,
      permissions,
      position,
    })),
    [
      {
        admin: true,
        name: "Admin",
        permissions: [...SPACE_PERMISSIONS],
        position: 0,
      },
    ],
  );
  assert.equal(await listSpaceRoles(ctx, "stranger@vera.chat", spaceId), null);
  const owner = await seen(ctx, OWNER, spaceId);
  assert.deepEqual(owner.permissions, [...SPACE_PERMISSIONS]);
  const member = await seen(ctx, MAYA, spaceId);
  assert.deepEqual(member.permissions, ["invite", "addEmoji"]);
  assert.deepEqual(member.everyonePermissions, ["invite", "addEmoji"]);
  assert.equal(member.role, "member");
  assert.equal(member.roleIds, undefined);
});

void test("a role's permissions let its members do more", async () => {
  const { admin, ctx, spaceId } = await setup();
  function channel(n: number) {
    return {
      conversationId: createdId("channel", ADMIN, uuid(n)),
      name: "games",
      spaceId,
    };
  }
  await assert.rejects(
    createChannel(ctx, ADMIN, channel(10)),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await setSpaceMemberRole(ctx, OWNER, {
    accountId: ADMIN,
    on: true,
    roleId: admin,
    spaceId,
  });
  await createChannel(ctx, ADMIN, channel(11));
  await renameSpace(ctx, ADMIN, { name: "Club 2", spaceId });
  const admins = await seen(ctx, ADMIN, spaceId);
  assert.deepEqual(admins.permissions, [...SPACE_PERMISSIONS]);
  assert.deepEqual(admins.roleIds, [admin]);
  // Older apps still see a member.
  assert.equal(admins.role, "member");
  const page = await spaceMembers(ctx, OWNER, { spaceId });
  assert.deepEqual(
    page?.members.find((member) => member.accountId === ADMIN)?.roleIds,
    [admin],
  );
});

void test("the owner can stop everyone inviting", async () => {
  const { ctx, spaceId } = await setup();
  const { code } = await createSpaceInviteLink(ctx, MAYA, {
    expiresIn: 60_000,
    spaceId,
  });
  await inviteToSpace(ctx, MAYA, { members: ["sam@vera.chat"], spaceId });
  await setEveryonePermissions(ctx, OWNER, {
    permissions: ["addEmoji"],
    spaceId,
  });
  await assert.rejects(
    createSpaceInviteLink(ctx, MAYA, { spaceId }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await assert.rejects(
    inviteToSpace(ctx, MAYA, { members: ["new@vera.chat"], spaceId }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  // What they sent before stops working too.
  assert.equal(await spaceInviteLinkPreview(ctx, "new@vera.chat", code), null);
  await assert.rejects(
    joinSpaceWithLink(ctx, "new@vera.chat", { code }),
    /SPACE_INVITE_LINK_NOT_FOUND/,
  );
  await assert.rejects(
    setSpaceInviteLinkExpiry(ctx, MAYA, { code }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  // Still listed, so it can be revoked before it works again.
  assert.deepEqual(
    (await spaceInviteLinks(ctx, OWNER, spaceId)).map((link) => link.code),
    [code],
  );
  // An invitation to someone by name still stands.
  await acceptSpaceInvite(ctx, "sam@vera.chat", { spaceId });
  // The owner, and a role that grants it, still can.
  const { code: owners } = await createSpaceInviteLink(ctx, OWNER, { spaceId });
  await giveRole(ctx, spaceId, LEO, "Greeter", ["invite"], 20);
  await createSpaceInviteLink(ctx, LEO, { spaceId });
  await joinSpaceWithLink(ctx, "new@vera.chat", { code: owners });
  assert.deepEqual((await seen(ctx, MAYA, spaceId)).permissions, ["addEmoji"]);
  await assert.rejects(
    setEveryonePermissions(ctx, OWNER, { permissions: ["fly"], spaceId }),
    /INVALID_PERMISSION/,
  );
});

void test("emoji: everyone adds, removing takes manageEmoji", async () => {
  const { ctx, spaceId } = await setup();
  const id = customEmojiId(spaceId, uuid(30));
  await addCustomEmoji(ctx, MAYA, { id, name: "party", spaceId, url: URL });
  await assert.rejects(
    removeCustomEmoji(ctx, MAYA, { id }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await giveRole(ctx, spaceId, MOD, "Emoji", ["manageEmoji"], 31);
  await removeCustomEmoji(ctx, MOD, { id });
  await setEveryonePermissions(ctx, OWNER, { permissions: [], spaceId });
  await assert.rejects(
    addCustomEmoji(ctx, MAYA, {
      id: customEmojiId(spaceId, uuid(32)),
      name: "cool",
      spaceId,
      url: URL,
    }),
    /SPACE_PERMISSION_REQUIRED/,
  );
});

void test("manageInvites sees and deletes everyone's links", async () => {
  const { ctx, spaceId } = await setup();
  const { code } = await createSpaceInviteLink(ctx, MAYA, { spaceId });
  await createSpaceInviteLink(ctx, LEO, { spaceId });
  assert.equal((await spaceInviteLinks(ctx, LEO, spaceId)).length, 1);
  await assert.rejects(
    revokeSpaceInviteLink(ctx, LEO, { code }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await giveRole(ctx, spaceId, MOD, "Links", ["manageInvites"], 40);
  assert.equal((await spaceInviteLinks(ctx, MOD, spaceId)).length, 2);
  await revokeSpaceInviteLink(ctx, MOD, { code });
  assert.equal((await spaceInviteLinks(ctx, OWNER, spaceId)).length, 1);
});

void test("removing people reaches only those ranked below", async () => {
  const { admin, ctx, spaceId } = await setup();
  for (const accountId of [ADMIN, MOD]) {
    await setSpaceMemberRole(ctx, OWNER, {
      accountId,
      on: true,
      roleId: admin,
      spaceId,
    });
  }
  await giveRole(ctx, spaceId, LEO, "Helper", ["removeMembers"], 50);
  // Admins can't remove each other, or the owner.
  await assert.rejects(
    removeSpaceMember(ctx, ADMIN, { accountId: MOD, spaceId }),
    /SPACE_MEMBER_RANKS_ABOVE/,
  );
  await assert.rejects(
    removeSpaceMember(ctx, ADMIN, { accountId: OWNER, spaceId }),
    /SPACE_OWNER_CANNOT_LEAVE/,
  );
  // A lower role can't remove a higher one.
  await assert.rejects(
    removeSpaceMember(ctx, LEO, { accountId: ADMIN, spaceId }),
    /SPACE_MEMBER_RANKS_ABOVE/,
  );
  // Nobody without the permission removes anyone.
  await assert.rejects(
    removeSpaceMember(ctx, MAYA, { accountId: LEO, spaceId }),
    /SPACE_PERMISSION_REQUIRED/,
  );
  await removeSpaceMember(ctx, LEO, { accountId: MAYA, spaceId });
  await removeSpaceMember(ctx, ADMIN, { accountId: LEO, spaceId });
  await removeSpaceMember(ctx, OWNER, { accountId: ADMIN, spaceId });
  // Anyone may leave.
  await removeSpaceMember(ctx, MOD, { accountId: MOD, spaceId });
  assert.equal(await readSpace(ctx, MOD, spaceId), null);
});
