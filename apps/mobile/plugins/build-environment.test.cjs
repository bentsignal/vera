const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  buildEnvironmentProblems,
  checkBuildEnvironment,
} = require("./build-environment.cjs");

test("a store bundle without a PDS domain is refused", () => {
  assert.throws(() => checkBuildEnvironment({}), /EXPO_PUBLIC_VERA_DOMAIN/);
  assert.throws(
    () => checkBuildEnvironment({ EXPO_PUBLIC_VERA_DOMAIN: "" }),
    /EXPO_PUBLIC_VERA_DOMAIN/,
  );
});

test("a store bundle with the dev tools secret is refused", () => {
  assert.throws(
    () =>
      checkBuildEnvironment({
        EXPO_PUBLIC_DEV_TOOLS_SECRET: "secret",
        EXPO_PUBLIC_VERA_DOMAIN: "vera.chat",
      }),
    /EXPO_PUBLIC_DEV_TOOLS_SECRET/,
  );
  assert.equal(
    buildEnvironmentProblems({ EXPO_PUBLIC_DEV_TOOLS_SECRET: "secret" }).length,
    2,
  );
});

test("a store bundle that names its PDS builds", () => {
  assert.doesNotThrow(() =>
    checkBuildEnvironment({ EXPO_PUBLIC_VERA_DOMAIN: "vera.chat" }),
  );
});

const local = {
  APP_VARIANT: "development",
  VERA_LOCAL_METRO: "1",
  EXPO_PUBLIC_DEV_TOOLS_SECRET: "dummy",
};
const start = ["start", "--dev-client"];

test("local dev clients can use shared, fallback, isolated, and profiling Metro", () => {
  for (const domain of [undefined, "dev.vera.chat", "test.dev.vera.chat"]) {
    const env = { ...local, EXPO_PUBLIC_VERA_DOMAIN: domain };
    assert.deepEqual(buildEnvironmentProblems(env, start), []);
    assert.deepEqual(
      buildEnvironmentProblems({ ...env, NODE_ENV: "production" }, [
        ...start,
        "--no-dev",
        "--minify",
      ]),
      [],
    );
  }
});

test("internal builds and updates cannot inherit local Metro's secret", () => {
  const internal = {
    APP_VARIANT: "development",
    EXPO_PUBLIC_VERA_DOMAIN: "dev.vera.chat",
  };
  assert.doesNotThrow(() => checkBuildEnvironment(internal));
  for (const args of [
    [],
    ["start"],
    ["export"],
    ["export:embed"],
    ["update"],
  ]) {
    assert.equal(
      buildEnvironmentProblems({ ...local, ...internal }, args).length,
      1,
    );
  }
  for (const overrides of [
    { VERA_LOCAL_METRO: undefined },
    { VERA_LOCAL_METRO: "0" },
    { EAS_BUILD_PROFILE: "internal" },
    { EAS_BUILD: "true" },
    { APP_VARIANT: "", EXPO_PUBLIC_VERA_DOMAIN: "vera.chat" },
    { EXPO_PUBLIC_VERA_DOMAIN: "vera.chat" },
  ]) {
    assert.equal(
      buildEnvironmentProblems({ ...local, ...overrides }, start).length,
      1,
    );
  }
});
