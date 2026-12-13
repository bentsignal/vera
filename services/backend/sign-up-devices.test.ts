import assert from "node:assert/strict";
import test from "node:test";

import { PROVIDER_TIMEOUT_MS, providerCall } from "./sign-up-devices-core.ts";
import {
  CONFIG,
  fakeApple,
  iphone,
  memoryStore,
  refusal,
  signUp,
} from "./sign-up-devices-testing.ts";
import {
  checkSignUpDevice,
  deviceCheckConfig,
  finishSignUpDevice,
  parseDeviceProof,
} from "./sign-up-devices.ts";

void test("production asks for a proof unless told not to; dev deployments don't", () => {
  assert.equal(deviceCheckConfig({}).required, true);
  assert.equal(deviceCheckConfig({ DEV_TOOLS: "true" }).required, false);
  assert.equal(
    deviceCheckConfig({ DEV_TOOLS: "true", SIGN_UP_DEVICE_CHECK: "required" })
      .required,
    true,
  );
  assert.equal(
    deviceCheckConfig({ SIGN_UP_DEVICE_CHECK: "off" }).required,
    false,
  );
  // A typo doesn't turn it off.
  assert.equal(
    deviceCheckConfig({ SIGN_UP_DEVICE_CHECK: "of" }).required,
    true,
  );
});

void test("one account per phone unless set higher, and never past three", () => {
  assert.equal(deviceCheckConfig({}).limit, 1);
  assert.equal(deviceCheckConfig({ SIGN_UPS_PER_DEVICE: "2" }).limit, 2);
  // Two bits at Apple count to three.
  assert.equal(deviceCheckConfig({ SIGN_UPS_PER_DEVICE: "9" }).limit, 3);
  assert.equal(deviceCheckConfig({ SIGN_UPS_PER_DEVICE: "0" }).limit, 1);
  assert.equal(deviceCheckConfig({ SIGN_UPS_PER_DEVICE: "x" }).limit, 1);
});

void test("malformed proofs count as none", () => {
  assert.equal(parseDeviceProof(null), null);
  assert.equal(parseDeviceProof({ platform: "ios" }), null);
  assert.equal(parseDeviceProof({ platform: "ios", token: "" }), null);
  assert.equal(parseDeviceProof({ platform: "windows", token: "x" }), null);
  assert.equal(parseDeviceProof({ platform: "android", token: "x" }), null);
  assert.equal(
    parseDeviceProof({
      androidId: "not hex!",
      platform: "android",
      token: "x",
    }),
    null,
  );
  assert.deepEqual(
    parseDeviceProof({ androidId: "ABC123", platform: "android", token: "x" }),
    { androidId: "abc123", platform: "android", token: "x" },
  );
});

void test("an iPhone gets one account, and a second is refused", async () => {
  const apple = fakeApple();
  const { store } = memoryStore();
  assert.equal(await signUp(store, apple.fetcher, iphone("first")), null);
  assert.deepEqual(apple.bits.get("phone-1"), { bit0: true, bit1: false });
  // Apple's bits outlast a reinstall, so a fresh token for the same phone
  // finds them too.
  assert.equal(
    await signUp(store, apple.fetcher, iphone("second")),
    "DEVICE_LIMIT",
  );
  assert.equal(
    await signUp(store, apple.fetcher, iphone("third", "phone-2")),
    null,
  );
});

void test("the limit can go up to three per iPhone", async () => {
  const apple = fakeApple();
  const { store } = memoryStore();
  const config = { ...CONFIG, limit: 3 };
  for (const name of ["a", "b", "c"]) {
    assert.equal(
      await signUp(store, apple.fetcher, iphone(name), config),
      null,
    );
  }
  assert.deepEqual(apple.bits.get("phone-1"), { bit0: true, bit1: true });
  assert.equal(
    await signUp(store, apple.fetcher, iphone("d"), config),
    "DEVICE_LIMIT",
  );
});

void test("a sign-up without a proof, or with a forged one, is refused", async () => {
  const apple = fakeApple();
  const { store } = memoryStore();
  assert.equal(
    await signUp(store, apple.fetcher, {
      address: "a@vera.chat",
      registrationId: crypto.randomUUID(),
      device: null,
      username: "a",
    }),
    "DEVICE_PROOF_REQUIRED",
  );
  assert.equal(
    await signUp(store, apple.fetcher, iphone("a", "made-up")),
    "DEVICE_PROOF_INVALID",
  );
});

void test("production never asks Apple's development host, and refuses a dev client's token", async () => {
  const apple = fakeApple({ developmentOnly: ["phone-dev"] });
  const asked: string[] = [];
  function fetcher(input: string | URL | Request, init?: RequestInit) {
    asked.push(input instanceof Request ? input.url : input.toString());
    return apple.fetcher(input, init);
  }
  const { store } = memoryStore();
  assert.equal(
    await signUp(store, fetcher, iphone("a", "phone-dev")),
    "DEVICE_PROOF_INVALID",
  );
  assert.equal(apple.bits.size, 0);
  assert.ok(asked.length > 0);
  assert.ok(asked.every((url) => !url.includes("api.development.")));
});

void test("a dev deployment never counts a phone at Apple's production host", async () => {
  // An internal or TestFlight build's token is a production one.
  const apple = fakeApple();
  const { store } = memoryStore();
  const dev = {
    ...deviceCheckConfig({
      DEV_TOOLS: "true",
      SIGN_UP_DEVICE_CHECK: "required",
    }),
    apple: CONFIG.apple,
  };
  assert.match(dev.appleHost, /api\.development\./);
  assert.equal(
    await signUp(store, apple.fetcher, iphone("a"), dev),
    "DEVICE_PROOF_INVALID",
  );
  assert.equal(apple.bits.size, 0);
  // A development-signed dev client is still checked there.
  const devClient = fakeApple({ developmentOnly: ["phone-dev"] });
  assert.equal(
    await signUp(store, devClient.fetcher, iphone("b", "phone-dev"), dev),
    null,
  );
  assert.equal(
    await signUp(store, devClient.fetcher, iphone("c", "phone-dev"), dev),
    "DEVICE_LIMIT",
  );
});

void test("when Apple is down or the PDS isn't set up, sign-ups wait instead of skipping the check", async () => {
  const { store } = memoryStore();
  assert.equal(
    await signUp(store, fakeApple({ down: true }).fetcher, iphone("a")),
    "DEVICE_CHECK_UNAVAILABLE",
  );
  assert.equal(
    await signUp(
      store,
      fakeApple().fetcher,
      iphone("a"),
      deviceCheckConfig({}),
    ),
    "DEVICE_CHECK_UNAVAILABLE",
  );
});

void test("switched off, nothing is asked", async () => {
  const { store } = memoryStore();
  const off = deviceCheckConfig({ DEV_TOOLS: "true" });
  const proofless = {
    registrationId: crypto.randomUUID(),
    address: "a@vera.chat",
    device: null,
    username: "a",
  };
  assert.equal(await signUp(store, fakeApple().fetcher, proofless, off), null);
});

void test("an operator's allowance lets one username past, once, uncounted", async () => {
  const apple = fakeApple();
  const { allowances, store } = memoryStore();
  assert.equal(await signUp(store, apple.fetcher, iphone("first")), null);
  allowances.add("tester@vera.chat");
  assert.equal(await signUp(store, apple.fetcher, iphone("tester")), null);
  assert.deepEqual(apple.bits.get("phone-1"), { bit0: true, bit1: false });
  assert.equal(
    await signUp(store, apple.fetcher, iphone("tester")),
    "DEVICE_LIMIT",
  );
});

void test("two sign-ups sent at once from one iPhone can't both get through", async () => {
  const apple = fakeApple();
  const { store } = memoryStore();
  const results = await Promise.all([
    signUp(store, apple.fetcher, iphone("first")),
    signUp(store, apple.fetcher, iphone("second")),
    signUp(store, apple.fetcher, iphone("third")),
  ]);
  assert.deepEqual(results.filter((result) => result === null).length, 1);
  assert.deepEqual(
    results.filter((result) => result === "DEVICE_LIMIT").length,
    2,
  );
});

void test("a delayed Apple query cannot write or release the next owner's lease", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const { store } = memoryStore();
  const apple = fakeApple();
  async function fetcher(
    input: Parameters<typeof fetch>[0],
    init?: RequestInit,
  ) {
    const result = await apple.fetcher(input, init);
    t.mock.timers.tick(31_000);
    assert.ok(await store.lock("next"));
    return result;
  }
  assert.equal(
    await refusal(() =>
      finishSignUpDevice(store, CONFIG, iphone("first"), fetcher),
    ),
    "DEVICE_CHECK_UNAVAILABLE",
  );
  assert.equal(apple.bits.size, 0);
  assert.equal(await store.lock("third"), null);
  assert.equal(await store.unlock("next"), true);
});

void test("an Apple update that returns after expiry cannot authorize sign-up", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const { store } = memoryStore();
  const apple = fakeApple();
  async function fetcher(
    input: Parameters<typeof fetch>[0],
    init?: RequestInit,
  ) {
    const result = await apple.fetcher(input, init);
    if (typeof input === "string" && input.endsWith("update_two_bits"))
      t.mock.timers.tick(31_000);
    return result;
  }
  assert.equal(
    await refusal(() =>
      finishSignUpDevice(store, CONFIG, iphone("first"), fetcher),
    ),
    "DEVICE_CHECK_UNAVAILABLE",
  );
});

void test("provider deadlines abort even when reading the body stalls", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let aborted = false;
  const attempt = refusal(() =>
    providerCall((signal) => {
      signal.addEventListener("abort", () => {
        aborted = true;
      });
      return new Promise<never>(() => {
        /* no response */
      });
    }),
  );
  t.mock.timers.tick(PROVIDER_TIMEOUT_MS);
  assert.equal(await attempt, "DEVICE_CHECK_UNAVAILABLE");
  assert.ok(aborted);
});

void test("both sign-up steps stop before provider calls when out of budget", async () => {
  const { store } = memoryStore();
  const steps: string[] = [];
  const limited = {
    ...store,
    take: (flow: string) => {
      steps.push(flow);
      return Promise.resolve(false);
    },
  };
  let calls = 0;
  function fetcher() {
    calls++;
    return Promise.resolve(new Response(null, { status: 503 }));
  }
  for (const step of [checkSignUpDevice, finishSignUpDevice]) {
    assert.equal(
      await refusal(() => step(limited, CONFIG, iphone("test"), fetcher)),
      "DEVICE_CHECK_UNAVAILABLE",
    );
  }
  assert.deepEqual(steps, ["check", "finish"]);
  assert.equal(calls, 0);
});
