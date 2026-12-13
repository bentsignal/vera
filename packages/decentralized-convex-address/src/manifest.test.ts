import assert from "node:assert/strict";
import test from "node:test";

import { discoverPds } from "./discovery.ts";

void test("server discovery stops reading an oversized streamed manifest", async () => {
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(64 * 1024));
      controller.enqueue(new Uint8Array(1));
    },
    cancel() {
      cancelled = true;
    },
  });
  await assert.rejects(
    discoverPds("home.example", {
      publicOnly: true,
      resolveTxt: () =>
        Promise.resolve(["v=pds1;url=https://home.example/manifest"]),
      resolveHost: () => Promise.resolve(["203.0.113.10"]),
      fetch: () => Promise.resolve(new Response(body)),
    }),
    /manifest too large/,
  );
  assert.ok(cancelled);
});
