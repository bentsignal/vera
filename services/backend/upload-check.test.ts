import assert from "node:assert/strict";
import { test } from "node:test";
import type { TestContext } from "node:test";

import { UPLOAD_URL_LIFETIME_SECONDS } from "./convex/bunny.ts";
import {
  checkStoredUpload,
  FIRST_CHECK_MS,
  RECHECK_MS,
  uploadSettlement,
} from "./upload-check.ts";
import { MAX_UPLOAD_BYTES, UPLOAD_WINDOW_MS } from "./upload-limits.ts";

const storage = {
  cdnUrl: "https://cdn.example",
  endpoint: "https://storage.example",
  prefix: "media",
  region: "ny",
  secret: "test",
  zone: "test",
};

const pending = { bytes: MAX_UPLOAD_BYTES, checked: false, path: "media/test" };
const measured = { ...pending, bytes: 10, checked: true };

void test("only the first measurement schedules a delayed recheck", () => {
  assert.ok(FIRST_CHECK_MS > UPLOAD_URL_LIFETIME_SECONDS * 1000);
  assert.ok(RECHECK_MS > 0 && FIRST_CHECK_MS + RECHECK_MS < UPLOAD_WINDOW_MS);
  assert.deepEqual(uploadSettlement(pending, 10), {
    patch: { bytes: 10, checked: true },
    recheck: true,
  });
  assert.equal(uploadSettlement(measured, 10), null);
  assert.equal(uploadSettlement(measured, null), null);
  assert.deepEqual(uploadSettlement(measured, 25), {
    patch: { bytes: 25, checked: true },
    recheck: false,
  });
  assert.equal(uploadSettlement(pending, null)?.recheck, false);
  assert.equal(
    uploadSettlement({ ...pending, path: undefined }, 10)?.recheck,
    false,
  );
  assert.equal(uploadSettlement({ ...measured, path: undefined }, 20), null);
});

function simulate(t: TestContext, responses: Response[]) {
  const methods: string[] = [];
  t.mock.method(globalThis, "fetch", (_url: unknown, init: RequestInit) => {
    methods.push(init.method ?? "");
    const response = responses.shift();
    assert.ok(response);
    return Promise.resolve(response);
  });
  const scheduled: { delay: number; attempt: number; retry?: number }[] = [];
  const row: typeof measured & { oversize?: boolean } = { ...measured };
  function check(attempt = 0, retry = 0) {
    return checkStoredUpload(storage, row.path, {
      attempt,
      retry,
      checked: row.checked,
      schedule: (delay, next) => {
        scheduled.push({ delay, ...next });
        return Promise.resolve();
      },
      settle: (bytes) => {
        Object.assign(row, uploadSettlement(row, bytes)?.patch);
        return Promise.resolve();
      },
    });
  }
  return { check, methods, row, scheduled };
}

function head(length: string) {
  return new Response(null, { headers: { "content-length": length } });
}

void test("an oversized replacement stays counted across a failed delete and a retry", async (t) => {
  const bytes = MAX_UPLOAD_BYTES + 1;
  const { check, methods, row, scheduled } = simulate(t, [
    head(String(bytes)),
    new Response(null, { status: 503 }),
    head(String(bytes)),
    new Response(null, { status: 404 }),
    new Response(null, { status: 404 }),
  ]);
  await check();
  assert.deepEqual(row, { ...measured, bytes, oversize: true });
  assert.deepEqual(scheduled, [{ delay: 60_000, attempt: 0, retry: 1 }]);
  await check(0, 1);
  await check();
  assert.deepEqual(methods, ["HEAD", "DELETE", "HEAD", "DELETE", "HEAD"]);
  assert.deepEqual(row, { ...measured, bytes, oversize: true });
  assert.equal(scheduled.length, 1);
});

void test("failed or invalid size checks retry without settling, even on the last lookup", async (t) => {
  const { check, row, scheduled } = simulate(t, [
    new Response(null, { status: 503 }),
    new Response(null),
    head("0.5"),
    head("0"),
  ]);
  Object.assign(row, pending);
  for (let retry = 0; retry < 3; retry++) {
    await check(3, retry);
    assert.deepEqual(row, pending);
    assert.equal(scheduled[retry]?.attempt, 3);
    assert.equal(scheduled[retry]?.retry, retry + 1);
  }
  await check(3, 3);
  assert.deepEqual(row, { ...measured, bytes: 0 });
  assert.equal(scheduled.length, 3);
});

void test("persistent errors surface after bounded retries and keep the last size", async (t) => {
  const { check, row, scheduled } = simulate(t, [head("-1")]);
  await assert.rejects(check(0, 3), /no valid size/);
  assert.deepEqual(row, measured);
  assert.deepEqual(scheduled, []);
});

void test("only a final confirmed absence releases a missing upload", async (t) => {
  const { check, row, scheduled } = simulate(
    t,
    Array.from({ length: 4 }, () => new Response(null, { status: 404 })),
  );
  Object.assign(row, pending);
  for (let attempt = 0; attempt < 3; attempt++) {
    await check(attempt);
    assert.deepEqual(row, pending);
    assert.equal(scheduled[attempt]?.attempt, attempt + 1);
  }
  await check(3);
  assert.deepEqual(row, { ...measured, bytes: 0 });
  assert.equal(scheduled.length, 3);
});
