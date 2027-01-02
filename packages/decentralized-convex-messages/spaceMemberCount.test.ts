import assert from "node:assert/strict";
import test from "node:test";

import { space as readSpace } from "./spaceQueries.ts";
import { giveRole, LEO, MAYA, OWNER, setup } from "./spaceRoles.testing.ts";
import { setSpaceMemberRole } from "./spaceRoles.ts";
import { addSpaceMembers, removeSpaceMember } from "./spaces.ts";

async function countOf(
  ctx: Awaited<ReturnType<typeof setup>>["ctx"],
  spaceId: string,
) {
  return (await readSpace(ctx, OWNER, spaceId))?.memberCount;
}

void test("a space counts its members as they join and leave", async () => {
  const { ctx, spaceId } = await setup();
  assert.equal(await countOf(ctx, spaceId), 5);
  await addSpaceMembers(ctx, OWNER, {
    members: ["jo@vera.chat", MAYA],
    spaceId,
  });
  // Maya was in already.
  assert.equal(await countOf(ctx, spaceId), 6);
  await removeSpaceMember(ctx, MAYA, { accountId: MAYA, spaceId });
  await removeSpaceMember(ctx, OWNER, { accountId: LEO, spaceId });
  assert.equal(await countOf(ctx, spaceId), 4);
});

void test("a space from before the count keeps one once someone leaves", async () => {
  const { ctx, spaceId } = await setup();
  const space = await ctx.db
    .query("spaces")
    .withIndex("by_space", (index) => index.eq("spaceId", spaceId))
    .unique();
  assert.ok(space);
  await ctx.db.patch(space._id, { memberCount: undefined });
  assert.equal(await countOf(ctx, spaceId), 5);
  await removeSpaceMember(ctx, MAYA, { accountId: MAYA, spaceId });
  assert.equal(await countOf(ctx, spaceId), 4);
  const after = await ctx.db.get(space._id);
  assert.equal(after?.memberCount, 4);
});

void test("a big space lists its owner and people with roles first", async () => {
  const { ctx, spaceId } = await setup();
  const zed = "zed@vera.chat";
  const many = Array.from(
    { length: 60 },
    (_, n) => `m${String(n).padStart(2, "0")}@vera.chat`,
  );
  await addSpaceMembers(ctx, OWNER, { members: [...many, zed], spaceId });
  const roleId = await giveRole(ctx, spaceId, zed, "Mod", [], 20);
  async function firstPage() {
    const read = await readSpace(ctx, MAYA, spaceId);
    return read?.members.map((member) => member.accountId) ?? [];
  }
  const listed = await firstPage();
  assert.deepEqual(listed.slice(0, 2), [OWNER, zed]);
  // The page itself, by address, ends where the next starts.
  assert.equal(listed.at(-1), "m47@vera.chat");
  await setSpaceMemberRole(ctx, OWNER, {
    accountId: zed,
    on: false,
    roleId,
    spaceId,
  });
  assert.ok(!(await firstPage()).includes(zed));
});
