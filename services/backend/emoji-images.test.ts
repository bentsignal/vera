import assert from "node:assert/strict";
import test from "node:test";

import { checkEmojiImage, mediaBases } from "./emoji-images.ts";

const BUNNY: Record<string, string> = {
  BUNNY_CDN_URL: "https://media.vera.chat",
  BUNNY_PATH_PREFIX: "prod",
  CONVEX_CLOUD_URL: "https://happy-otter-123.convex.cloud",
  CONVEX_SITE_URL: "https://happy-otter-123.convex.site",
};

function environment(values: Record<string, string>) {
  return (name: string) => values[name] ?? null;
}

const identity = {
  issuer: "https://vera.chat",
  subject: "me",
  tokenIdentifier: "me",
};

function add(url: string, plugin = "messages") {
  return {
    identity,
    operation: {
      args: { id: "me@vera.chat/x", name: "party", url },
      type: "addCustomEmoji",
    },
    plugin,
  };
}

void test("this PDS's media is its CDN path and its Convex storage", () => {
  assert.deepEqual(mediaBases(environment(BUNNY)), [
    "https://media.vera.chat/prod/",
    "https://happy-otter-123.convex.cloud/api/storage/",
    "https://happy-otter-123.convex.site/api/storage/",
  ]);
  const { CONVEX_CLOUD_URL = "" } = BUNNY;
  assert.deepEqual(mediaBases(environment({ CONVEX_CLOUD_URL })), [
    "https://happy-otter-123.convex.cloud/api/storage/",
  ]);
});

void test("a custom emoji's image must be in this PDS's media", () => {
  const env = environment(BUNNY);
  for (const url of [
    "https://media.vera.chat/prod/0b6c3f52.png",
    "https://happy-otter-123.convex.cloud/api/storage/0b6c3f52-55a8-4f0e-9a8c-0d8e2c1a7f10",
  ]) {
    checkEmojiImage(add(url), env);
  }
  for (const url of [
    "https://media.vera.chat/dev/0b6c3f52.png",
    "https://elsewhere.example/prod/0b6c3f52.png",
    "https://other-deployment.convex.cloud/api/storage/1",
    "http://media.vera.chat/prod/0b6c3f52.png",
  ]) {
    assert.throws(() => {
      checkEmojiImage(add(url), env);
    }, /EMOJI_IMAGE_NOT_LOCAL/);
  }
  // Other writes pass.
  checkEmojiImage(add("https://elsewhere.example/a.png", "accounts"), env);
  checkEmojiImage(
    {
      identity,
      operation: { args: { url: "x" }, type: "send" },
      plugin: "messages",
    },
    env,
  );
});

function update(type: string, args: Record<string, unknown>) {
  return { identity, operation: { args, type }, plugin: "messages" };
}

void test("space and channel pictures must be in this PDS's media", () => {
  const env = environment(BUNNY);
  const local = "https://media.vera.chat/prod/0b6c3f52.jpg";
  const remote = "https://elsewhere.example/prod/0b6c3f52.jpg";
  checkEmojiImage(
    update("updateSpace", { photoUrl: local, spaceId: "s" }),
    env,
  );
  checkEmojiImage(
    update("updateSpace", { bannerUrl: null, name: "Club", spaceId: "s" }),
    env,
  );
  checkEmojiImage(
    update("updateChannel", { conversationId: "c", photoUrl: local }),
    env,
  );
  for (const args of [
    { bannerUrl: remote, spaceId: "s" },
    { bannerUrl: local, photoUrl: remote, spaceId: "s" },
  ]) {
    assert.throws(
      () => checkEmojiImage(update("updateSpace", args), env),
      /PICTURE_NOT_LOCAL/,
    );
  }
  assert.throws(
    () =>
      checkEmojiImage(
        update("updateChannel", { conversationId: "c", photoUrl: remote }),
        env,
      ),
    /PICTURE_NOT_LOCAL/,
  );
  assert.throws(
    () =>
      checkEmojiImage(
        update("createChannel", {
          name: "art",
          photoUrl: remote,
          spaceId: "s",
        }),
        env,
      ),
    /PICTURE_NOT_LOCAL/,
  );
});
