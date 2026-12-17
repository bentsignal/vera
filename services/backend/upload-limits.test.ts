import assert from "node:assert/strict";
import { test } from "node:test";

import type { UploadRecord } from "./upload-limits.ts";
import {
  emojiContentType,
  localAccountId,
  MAX_EMOJI_BYTES,
  MAX_UNCHECKED_UPLOADS,
  MAX_UPLOAD_BYTES,
  UPLOAD_WINDOW_BYTES,
  UPLOAD_WINDOW_MS,
  uploadContentType,
  uploadExtension,
  uploadOversize,
  uploadRefusal,
  uploadSizeAllowed,
  uploadTooBig,
} from "./upload-limits.ts";

const NOW = 1_800_000_000_000;

function checked(bytes: number, agoMs = 60_000): UploadRecord {
  return { bytes, checked: true, createdAt: NOW - agoMs };
}

void test("an unknown size (0) is allowed, as older apps send for video posters", () => {
  assert.equal(uploadSizeAllowed(0), true);
});

void test("one limit, 50 MB, for every kind of file", () => {
  assert.equal(MAX_UPLOAD_BYTES, 50_000_000);
});

void test("an upload stops at the limit", () => {
  // A 33 MB PDF, which the old 20 MB file limit turned away, goes.
  assert.equal(uploadSizeAllowed(33_000_000), true);
  assert.equal(uploadSizeAllowed(MAX_UPLOAD_BYTES), true);
  assert.equal(uploadSizeAllowed(MAX_UPLOAD_BYTES + 1), false);
});

void test("only whole, nonnegative byte counts are accepted", () => {
  assert.equal(uploadSizeAllowed(-1), false);
  assert.equal(uploadRefusal([], 1.5, NOW), "UPLOAD_TOO_LARGE");
  assert.equal(uploadSizeAllowed(Number.NaN), false);
  assert.equal(uploadSizeAllowed(Number.POSITIVE_INFINITY), false);
});

void test("a new account can upload", () => {
  assert.equal(uploadRefusal([], 40_000_000, NOW), null);
});

void test("an upload claiming more than the limit is refused", () => {
  assert.equal(uploadRefusal([], 50_000_001, NOW), "UPLOAD_TOO_LARGE");
});

void test("the day's allowance runs out", () => {
  const used = Array.from({ length: 39 }, () => checked(50_000_000));
  assert.equal(uploadRefusal(used, 50_000_000, NOW), null);
  const full = [...used, checked(50_000_000)];
  assert.equal(uploadRefusal(full, 1_000, NOW), "UPLOAD_LIMIT_REACHED");
  assert.equal(
    full.reduce((sum, upload) => sum + upload.bytes, 0),
    UPLOAD_WINDOW_BYTES,
  );
});

void test("uploads older than the window stop counting", () => {
  const old = Array.from({ length: 40 }, () =>
    checked(50_000_000, UPLOAD_WINDOW_MS + 1),
  );
  assert.equal(uploadRefusal(old, 50_000_000, NOW), null);
});

void test("each pending upload reserves a full file until measured", () => {
  const recent = [checked(UPLOAD_WINDOW_BYTES - MAX_UPLOAD_BYTES)];
  const pending = { bytes: 1000, checked: false, createdAt: NOW };
  for (const size of [0, 1000, MAX_UPLOAD_BYTES]) {
    assert.equal(uploadRefusal(recent, size, NOW), null);
    assert.equal(
      uploadRefusal([...recent, checked(1)], size, NOW),
      "UPLOAD_LIMIT_REACHED",
    );
  }
  const room = [checked(UPLOAD_WINDOW_BYTES - MAX_UPLOAD_BYTES - 1000)];
  assert.equal(
    uploadRefusal([...room, pending], 1, NOW),
    "UPLOAD_LIMIT_REACHED",
  );
  assert.equal(uploadRefusal([...room, checked(1000)], 1, NOW), null);
});

void test("two batches of ten photos with posters can start together", () => {
  const recent: UploadRecord[] = [];
  for (let i = 0; i < 40; i++) {
    assert.equal(uploadRefusal(recent, 1000, NOW), null);
    recent.push({ bytes: MAX_UPLOAD_BYTES, checked: false, createdAt: NOW });
  }
});

void test("too many uploads in flight at once are refused", () => {
  const pending = Array.from(
    { length: MAX_UNCHECKED_UPLOADS },
    (): UploadRecord => ({ bytes: 1_000, checked: false, createdAt: NOW }),
  );
  assert.equal(uploadRefusal(pending, 1_000, NOW), "UPLOAD_LIMIT_REACHED");
  assert.equal(uploadRefusal(pending.slice(1), 1_000, NOW), null);
});

void test("an account that sent more than it said is stopped for the day", () => {
  const caught: UploadRecord = { ...checked(80_000_000), oversize: true };
  assert.equal(uploadRefusal([caught], 1_000, NOW), "UPLOAD_LIMIT_REACHED");
  assert.equal(
    uploadRefusal(
      [{ ...caught, createdAt: NOW - UPLOAD_WINDOW_MS - 1 }],
      1_000,
      NOW,
    ),
    null,
  );
});

void test("a landed upload over the limit is deleted", () => {
  assert.equal(uploadOversize(50_000_000), false);
  assert.equal(uploadOversize(50_000_001), true);
});

void test("only this PDS's own accounts upload", () => {
  assert.notEqual(
    localAccountId({ accountId: "sam@vera.chat" }, "vera.chat"),
    null,
  );
  assert.notEqual(
    localAccountId({ accountId: "Sam@Vera.Chat" }, "vera.chat"),
    null,
  );
  assert.equal(localAccountId(null, "vera.chat"), null);
  assert.equal(
    localAccountId({ accountId: "sam@other.example" }, "vera.chat"),
    null,
  );
  assert.equal(
    localAccountId({ accountId: "sam@vera.chat.other.example" }, "vera.chat"),
    null,
  );
  assert.equal(
    localAccountId(
      { accountId: "sam@vera.chat", federated: true },
      "vera.chat",
    ),
    null,
  );
  assert.equal(localAccountId({ accountId: "@vera.chat" }, "vera.chat"), null);
  assert.equal(localAccountId({ accountId: 42 }, "vera.chat"), null);
  assert.equal(localAccountId({}, "vera.chat"), null);
});

void test("ordinary types are stored as sent, lowercased", () => {
  assert.equal(uploadContentType("image/jpeg"), "image/jpeg");
  assert.equal(uploadContentType("Video/MP4"), "video/mp4");
  assert.equal(uploadContentType("text/html"), "text/html");
  assert.equal(
    uploadContentType(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ),
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  );
});

void test("lists, parameters and junk in a type become a plain download", () => {
  for (const type of [
    "image/png, text/html",
    "image/png;charset=utf-8",
    "text/html\r\nX-Other: 1",
    "",
    "image",
    "image/",
    "/png",
  ]) {
    assert.equal(uploadContentType(type), "application/octet-stream", type);
  }
});

void test("the stored extension comes from the name, or bin", () => {
  assert.equal(uploadExtension("Report.PDF"), "pdf");
  assert.equal(uploadExtension("page.html"), "html");
  assert.equal(uploadExtension("noextension"), "bin");
  assert.equal(uploadExtension("../../evil/.."), "bin");
  assert.equal(uploadExtension("a.b/c"), "bin");
});

void test("a custom emoji is an image of at most 256 KB", () => {
  assert.equal(uploadRefusal([], MAX_EMOJI_BYTES, NOW, MAX_EMOJI_BYTES), null);
  assert.equal(
    uploadRefusal([], MAX_EMOJI_BYTES + 1, NOW, MAX_EMOJI_BYTES),
    "UPLOAD_TOO_LARGE",
  );
  assert.equal(uploadTooBig(MAX_EMOJI_BYTES + 1, MAX_EMOJI_BYTES), true);
  assert.equal(uploadTooBig(MAX_EMOJI_BYTES + 1), false);
  // Too big for an emoji isn't over the day's limit for any upload.
  assert.equal(uploadOversize(MAX_EMOJI_BYTES + 1), false);
  assert.equal(emojiContentType("image/png"), true);
  assert.equal(emojiContentType("image/svg+xml"), false);
  assert.equal(emojiContentType("text/html"), false);
});

void test("a pending emoji reserves only its own limit", () => {
  const pending: UploadRecord = {
    bytes: MAX_EMOJI_BYTES,
    checked: false,
    createdAt: NOW - 1000,
    maxBytes: MAX_EMOJI_BYTES,
  };
  const nearlyFull = checked(
    UPLOAD_WINDOW_BYTES - MAX_UPLOAD_BYTES - 2 * MAX_EMOJI_BYTES,
  );
  assert.equal(uploadRefusal([nearlyFull, pending], 1, NOW), null);
});
