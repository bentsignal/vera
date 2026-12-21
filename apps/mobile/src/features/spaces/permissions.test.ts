import assert from "node:assert/strict";
import { test } from "node:test";

import { can, canRemove, rankOf } from "./permissions.ts";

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
