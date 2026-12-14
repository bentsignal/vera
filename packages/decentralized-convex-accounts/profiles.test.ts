import assert from "node:assert/strict";
import test from "node:test";

import type { MutationCtx } from "./_generated/server.js";
import { profileHandlers } from "./dispatcher.ts";

const ACCOUNT = "me@vera.chat";
const PHOTO = "https://media.vera.chat/prod/photo.jpg";
const identity = {
  accountId: ACCOUNT,
  issuer: "test",
  subject: ACCOUNT,
  tokenIdentifier: ACCOUNT,
};

interface Profile {
  accountId: string;
  avatarUrl: string | null;
  displayName: string;
}

function database(initial?: Profile, bots: readonly string[] = []) {
  let profile = initial === undefined ? null : { ...initial, _id: "profile" };
  const ctx = {
    db: {
      query: (table: string) => ({
        withIndex: (
          _index: string,
          build: (range: {
            eq: (field: string, value: string) => void;
          }) => unknown,
        ) => {
          let accountId = "";
          build({
            eq: (_field, value) => {
              accountId = value;
            },
          });
          return {
            unique: () =>
              Promise.resolve(
                table === "profiles" && profile?.accountId === accountId
                  ? profile
                  : table === "bots" && bots.includes(accountId)
                    ? { _id: "bot", accountId }
                    : null,
              ),
          };
        },
      }),
      insert: (_table: string, value: Profile) => {
        profile = { ...value, _id: "profile" };
        return Promise.resolve("profile");
      },
      patch: (_id: string, value: Partial<Profile>) => {
        assert.ok(profile);
        profile = { ...profile, ...value };
        return Promise.resolve();
      },
    },
  };
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- Only the database methods used by the real handlers are needed.
  return ctx as unknown as MutationCtx;
}

void test("a delayed initializer cannot reset an existing name or photo", async () => {
  const ctx = database({
    accountId: ACCOUNT,
    avatarUrl: PHOTO,
    displayName: "My name",
  });
  const profile = await profileHandlers.mutations.upsertMyProfile(ctx, {
    args: { avatarUrl: null, displayName: "me", createOnly: true },
    identity,
  });
  assert.equal(profile.avatarUrl, PHOTO);
  assert.equal(profile.displayName, "My name");
});

void test("interleaved name and photo edits only change the requested field", async () => {
  const ctx = database({
    accountId: ACCOUNT,
    avatarUrl: null,
    displayName: "Original",
  });
  function update(args: { avatarUrl?: string | null; displayName?: string }) {
    return profileHandlers.mutations.upsertMyProfile(ctx, { args, identity });
  }
  await update({ avatarUrl: PHOTO });
  const renamed = await update({ displayName: "Edited" });
  assert.equal(renamed.avatarUrl, PHOTO);
  assert.equal(renamed.displayName, "Edited");
  const removed = await update({ avatarUrl: null });
  assert.equal(removed.avatarUrl, null);
  assert.equal(removed.displayName, "Edited");
  const replaced = await update({ avatarUrl: PHOTO });
  assert.equal(replaced.displayName, "Edited");
});

void test("an unauthenticated read is never mistaken for a missing profile", async () => {
  const ctx = database({
    accountId: ACCOUNT,
    avatarUrl: PHOTO,
    displayName: "My name",
  });
  await assert.rejects(
    profileHandlers.queries.getMyProfile(ctx, { args: {}, identity: null }),
    /AUTHENTICATED_ACCOUNT_REQUIRED/,
  );
  const profile = await profileHandlers.queries.getMyProfile(ctx, {
    args: {},
    identity,
  });
  assert.equal(profile?.avatarUrl, PHOTO);
});

void test("first initialization creates once and old full-profile writes still work", async () => {
  const ctx = database();
  assert.equal(
    await profileHandlers.queries.getMyProfile(ctx, { args: {}, identity }),
    null,
  );
  const created = await profileHandlers.mutations.upsertMyProfile(ctx, {
    args: { createOnly: true, displayName: "me" },
    identity,
  });
  assert.equal(created.avatarUrl, null);
  assert.equal(created.displayName, "me");
  const legacy = await profileHandlers.mutations.upsertMyProfile(ctx, {
    args: { avatarUrl: PHOTO, displayName: "Old app" },
    identity,
  });
  assert.equal(legacy.avatarUrl, PHOTO);
  assert.equal(legacy.displayName, "Old app");
  const repeated = await profileHandlers.mutations.upsertMyProfile(ctx, {
    args: { createOnly: true, displayName: "me" },
    identity,
  });
  assert.deepEqual(repeated, legacy);
});

void test("invalid name edits and unauthenticated writes leave the photo alone", async () => {
  const ctx = database({
    accountId: ACCOUNT,
    avatarUrl: PHOTO,
    displayName: "My name",
  });
  await assert.rejects(
    profileHandlers.mutations.upsertMyProfile(ctx, {
      args: { displayName: " " },
      identity,
    }),
    /INVALID_DISPLAY_NAME/,
  );
  await assert.rejects(
    profileHandlers.mutations.upsertMyProfile(ctx, {
      args: { avatarUrl: null },
      identity: null,
    }),
    /AUTHENTICATED_ACCOUNT_REQUIRED/,
  );
  const profile = await profileHandlers.queries.getMyProfile(ctx, {
    args: {},
    identity,
  });
  assert.ok(profile);
  assert.equal(profile.avatarUrl, PHOTO);
  assert.equal(profile.displayName, "My name");
});

void test("a photo must be an https web address", async () => {
  const ctx = database({
    accountId: ACCOUNT,
    avatarUrl: PHOTO,
    displayName: "My name",
  });
  for (const avatarUrl of [
    "http://media.example/photo.jpg",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
    "file:///etc/passwd",
    "not a url",
    `https://media.example/${"a".repeat(3000)}`,
  ]) {
    await assert.rejects(
      profileHandlers.mutations.upsertMyProfile(ctx, {
        args: { avatarUrl },
        identity,
      }),
      /INVALID_AVATAR_URL/,
      avatarUrl,
    );
  }
  const profile = await profileHandlers.queries.getMyProfile(ctx, {
    args: {},
    identity,
  });
  assert.equal(profile?.avatarUrl, PHOTO);
});

void test("an account ID outside the protocol's address format is refused", async () => {
  const ctx = database();
  for (const accountId of ["me", "x@vera.chat", "me@localhost", "a b@c.d"]) {
    await assert.rejects(
      profileHandlers.queries.getMyProfile(ctx, {
        args: {},
        identity: { ...identity, accountId },
      }),
      /AUTHENTICATED_ACCOUNT_REQUIRED/,
      accountId,
    );
  }
});

void test("a bot's profile says so, and a person's doesn't mention it", async () => {
  const profile = { accountId: ACCOUNT, avatarUrl: null, displayName: "Me" };
  const person = await profileHandlers.queries.getProfile(database(profile), {
    args: { accountId: ACCOUNT },
    identity,
  });
  assert.deepEqual(person, { ...profile, affiliated: false });
  const bot = await profileHandlers.queries.getProfile(
    database(profile, [ACCOUNT]),
    { args: { accountId: ACCOUNT }, identity },
  );
  assert.deepEqual(bot, { ...profile, affiliated: false, bot: true });
});
