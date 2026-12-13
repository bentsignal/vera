// Expo configures Metro for pnpm workspaces automatically.
const { getDefaultConfig } = require("expo/metro-config");
const { withUniwindConfig } = require("uniwind/metro");

const { checkBuildEnvironment } = require("./plugins/build-environment.cjs");

checkBuildEnvironment(process.env);

const config = getDefaultConfig(__dirname);

// Profiling Metro also makes production transforms. Keep its inlined dev
// credentials out of exports, including transforms cached before this split.
config.cacheVersion += process.env.EXPO_PUBLIC_DEV_TOOLS_SECRET
  ? "-local-dev-tools"
  : "-without-dev-tools";

// Uniwind must stay the outermost wrapper.
module.exports = withUniwindConfig(config, {
  cssEntryFile: "./src/global.css",
  dtsFile: "./src/uniwind-types.d.ts",
});
