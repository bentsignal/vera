import assert from "node:assert/strict";
import { test } from "node:test";

import {
  can,
  canGiveAdmin,
  canGiveRole,
  canRemove,
  rankOf,
  sortByRank,
} from "./permissions.ts";

const roles = [
  { admin: true, name: "Admin", permissions: [], position: 0, roleId: "a" },
  { admin: false, name: "Mods", permissions: [], position: 1, roleId: "m" },
];

void test("an older host's spaces follow today's rules", () => {
  assert.equal(can({ role: "owner" }, "manageChannels"), true);
  assert.equal(can({ role: "member" }, "invite"), true);
  assert.equal(can({ role: "member" }, "addEmoji"), true);
  assert.equal(can({ role: "member" }, "manageChannels"), false);
});

void test("a host's permissions say what you may", () => {
  const member = { permissions: ["manageChannels"], role: "member" } as const;
  assert.equal(can(member, "manageChannels"), true);
  assert.equal(can(member, "invite"), false);
  // Ones the app doesn't know are ignored.
  assert.equal(can({ permissions: ["fly"], role: "member" }, "invite"), false);
});

void test("people rank by their highest role", () => {
  assert.equal(rankOf({ role: "owner" }, roles), -1);
  assert.equal(rankOf({ role: "member", roleIds: ["m", "a"] }, roles), 0);
  assert.equal(rankOf({ role: "member", roleIds: ["gone"] }, roles), Infinity);
  assert.equal(rankOf({ role: "member" }, roles), Infinity);
});

void test("members list the owner, then the highest roles, first", () => {
  const members = [
    { id: "zed", role: "member" },
    { id: "mod", role: "member", roleIds: ["m"] },
    { id: "ann", role: "member" },
    { id: "admin", role: "member", roleIds: ["m", "a"] },
    { id: "owner", role: "owner" },
  ] as const;
  assert.deepEqual(
    sortByRank(members, roles).map(({ id }) => id),
    // People with the same rank keep their order.
    ["owner", "admin", "mod", "zed", "ann"],
  );
});

void test("you remove only people ranked below you", () => {
  const mod = {
    permissions: ["removeMembers"],
    role: "member",
    roleIds: ["m"],
  } as const;
  assert.equal(canRemove(mod, { role: "member" }, roles), true);
  assert.equal(
    canRemove(mod, { role: "member", roleIds: ["m"] }, roles),
    false,
  );
  assert.equal(
    canRemove(mod, { role: "member", roleIds: ["a"] }, roles),
    false,
  );
  assert.equal(canRemove(mod, { role: "owner" }, roles), false);
  assert.equal(
    canRemove({ role: "member", roleIds: ["m"] }, { role: "member" }, roles),
    false,
  );
  assert.equal(
    canRemove({ role: "owner" }, { role: "member", roleIds: ["a"] }, roles),
    true,
  );
});

void test("you give only roles whose permissions you have", () => {
  const builders = {
    admin: false,
    name: "Builders",
    permissions: ["manageChannels"],
    position: 2,
    roleId: "b",
  };
  const mod = {
    permissions: ["manageRoles"],
    role: "member",
    roleIds: ["m"],
  } as const;
  const [adminRole, mods] = roles;
  assert.ok(adminRole && mods);
  assert.equal(canGiveRole(mod, builders, roles), false);
  assert.equal(canGiveRole(mod, mods, roles), true);
  assert.equal(canGiveRole(mod, adminRole, roles), false);
  const admin = { ...mod, roleIds: ["a"] } as const;
  assert.equal(canGiveRole(admin, adminRole, roles), true);
  assert.equal(canGiveRole({ role: "owner" }, builders, roles), true);
});

void test("a space can keep giving out Administrator to its owner", () => {
  const [adminRole, mods] = roles;
  assert.ok(adminRole && mods);
  const admin = {
    ownerOnlyAdmin: true,
    permissions: ["manageRoles"],
    role: "member",
    roleIds: ["a"],
  } as const;
  assert.equal(canGiveAdmin(admin, roles), false);
  assert.equal(canGiveRole(admin, adminRole, roles), false);
  assert.equal(canGiveRole(admin, mods, roles), true);
  assert.equal(canGiveAdmin({ ...admin, ownerOnlyAdmin: false }, roles), true);
  assert.equal(
    canGiveAdmin({ ownerOnlyAdmin: true, role: "owner" }, roles),
    true,
  );
});
