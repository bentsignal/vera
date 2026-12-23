import { fakeCtx } from "./fakeCtx.ts";
import { createdId } from "./naming.ts";
import {
  createSpaceRole,
  listSpaceRoles,
  setSpaceMemberRole,
} from "./spaceRoles.ts";
import { createChannel, createSpace } from "./spaces.ts";

// Tests only: a space with an owner and four members, and roles made in
// it. The second dot in its name keeps Convex from bundling it as a module.

export const OWNER = "owner@vera.chat";
export const ADMIN = "admin@vera.chat";
export const MOD = "mod@vera.chat";
export const MAYA = "maya@vera.chat";
export const LEO = "leo@vera.chat";
export const URL = "https://media.vera.chat/prod/party.png";

export function uuid(n: number) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/** A space with an owner and four members, none with a role yet. */
export async function setup() {
  const fake = fakeCtx({});
  const { ctx } = fake;
  const { spaceId } = await createSpace(ctx, OWNER, {
    generalChannelId: createdId("channel", OWNER, uuid(1)),
    name: "Club",
    spaceId: createdId("space", OWNER, uuid(2)),
  });
  for (const accountId of [ADMIN, MOD, MAYA, LEO]) {
    await ctx.db.insert("spaceMembers", { accountId, role: "member", spaceId });
  }
  const roles = await listSpaceRoles(ctx, OWNER, spaceId);
  const admin = roles?.roles[0]?.roleId ?? "";
  return { ...fake, admin, spaceId };
}

/** Makes a role as the owner and gives it to `accountId`. */
export async function giveRole(
  ctx: ReturnType<typeof fakeCtx>["ctx"],
  spaceId: string,
  accountId: string,
  name: string,
  permissions: string[],
  n: number,
) {
  const { roleId } = await createSpaceRole(ctx, OWNER, {
    name,
    permissions,
    roleId: createdId("role", OWNER, uuid(n)),
    spaceId,
  });
  await setSpaceMemberRole(ctx, OWNER, {
    accountId,
    on: true,
    roleId,
    spaceId,
  });
  return roleId;
}

/** The owner adds a channel, with `n` making its ID. */
export async function addChannel(
  ctx: Awaited<ReturnType<typeof setup>>["ctx"],
  spaceId: string,
  name: string,
  n: number,
) {
  const { conversationId } = await createChannel(ctx, OWNER, {
    conversationId: createdId("channel", OWNER, uuid(n)),
    name,
    spaceId,
  });
  return conversationId;
}
