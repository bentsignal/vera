// Metro loads this before exports, OTA updates, and native bundle steps.
// Internal releases share APP_VARIANT with local dev clients. Only the
// worktree's "expo start --dev-client" may use the dev tools secret, even
// when an export inherits the entire environment of a running dev server.

/**
 * @param {Record<string, string | undefined>} env
 * @param {string[]} args
 */
function buildEnvironmentProblems(env, args = process.argv.slice(2)) {
  const problems = [];
  const development = env.APP_VARIANT === "development";
  const domain = env.EXPO_PUBLIC_VERA_DOMAIN;
  if (!development && !domain) {
    problems.push(
      "EXPO_PUBLIC_VERA_DOMAIN is unset: a store bundle would talk to the dev server. Set it (eas.json does for each profile).",
    );
  }
  const localMetro =
    development &&
    env.VERA_LOCAL_METRO === "1" &&
    args[0] === "start" &&
    args.includes("--dev-client") &&
    !env.EAS_BUILD &&
    !env.EAS_BUILD_PROFILE &&
    (domain === undefined ||
      domain === "dev.vera.chat" ||
      domain.endsWith(".dev.vera.chat"));
  if (env.EXPO_PUBLIC_DEV_TOOLS_SECRET && !localMetro) {
    problems.push(
      "EXPO_PUBLIC_DEV_TOOLS_SECRET is set: only local Vera Dev Metro servers may carry it.",
    );
  }
  return problems;
}

/** @param {Record<string, string | undefined>} env */
function checkBuildEnvironment(env) {
  const problems = buildEnvironmentProblems(env);
  if (problems.length > 0) {
    throw new Error(`Refusing to bundle Vera:\n- ${problems.join("\n- ")}`);
  }
}

module.exports = { buildEnvironmentProblems, checkBuildEnvironment };
