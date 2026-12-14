# This worktree's Metro, shared by scripts/sim.sh (simulators) and
# scripts/phone.sh (Shawn's phone). Metro listens on every interface and
# answers with bundle URLs on whatever host the device used, so one Metro
# serves 127.0.0.1 and the Mac's Wi-Fi address at once. Its state is $STATE_DIR/metro;
# each device using it keeps a file in $STATE_DIR (ios, android, phone-ios,
# phone-android), and Metro stops when the last one goes.
#
# Sourced with ROOT, MOBILE, and STATE_DIR set.

# Every development binary is Vera Dev (app.config.ts), and Metro serves its
# config, so Metro, fingerprints, and prebuilds all use the dev variant.
export APP_VARIANT=development

hash_of() { printf '%s' "$1" | cksum | cut -d' ' -f1; }

load_metro() {
  PORT="" METRO_PID=""
  # shellcheck disable=SC1091
  [ -f "$STATE_DIR/metro" ] && . "$STATE_DIR/metro"
  return 0
}
save_metro() {
  printf 'PORT=%s\nMETRO_PID=%s\n' "$PORT" "$METRO_PID" >"$STATE_DIR/metro"
}

port_in_use() { lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; }

# Whether Metro can listen on every interface at port $1. lsof misses
# Tailscale's listeners (its system extension holds them), which take the
# port on the tailnet address and make Expo give up on it.
port_free() {
  node -e 'const s = require("node:net").createServer();
s.on("error", () => process.exit(1));
s.listen(Number(process.argv[1]), () => s.close(() => process.exit(0)));' "$1"
}

# Drops a Metro proxy that scripts/phone.sh left on port $1 (a serve from
# the port to itself on 127.0.0.1) when no Metro is behind it. Tailscale
# keeps serves across restarts and, after a reboot, binds them before Metro
# starts, so Metro couldn't take its own port back. phone.sh serves it again
# once Metro is up. Other serves on the port aren't Metro's and stay.
drop_stale_serve() {
  command -v tailscale >/dev/null || return 0
  tailscale serve status --json 2>/dev/null | node -e 'let s = "";
process.stdin.on("data", (d) => (s += d)).on("end", () => {
  const port = process.argv[1];
  let web = {};
  try { web = JSON.parse(s).Web ?? {}; } catch {}
  const ours = Object.entries(web).some(([host, { Handlers = {} }]) =>
    host.endsWith(`:${port}`) &&
    Object.values(Handlers).some((h) => h.Proxy === `http://127.0.0.1:${port}`));
  process.exit(ours ? 0 : 1);
});' "$1" || return 0
  echo "dropping a stale Tailscale proxy on port $1" >&2
  tailscale serve --https="$1" off >/dev/null 2>&1 || true
}

# A port Metro can listen on, from $1 up: one nothing listens on, with any
# stale proxy on it dropped first.
free_port() {
  local port=$1
  while port_in_use "$port" || { drop_stale_serve "$port" && ! port_free "$port"; }; do
    port=$((port + 1))
  done
  echo "$port"
}

metro_running() {
  [ -n "$METRO_PID" ] && kill -0 "$METRO_PID" 2>/dev/null &&
    curl -fsS "http://127.0.0.1:$PORT/status" 2>/dev/null | grep -q running
}

# What Metro's transform cache depends on beyond the source files. Its cache
# keys miss some dependency and config changes, and a stale cache can break
# startup ("Maximum call stack size exceeded" after a dependency update), so
# Metro clears it when these change.
# A profile bundle (see start_metro) inlines different env, so it counts, and
# so does a new dev tools secret (only its hash reaches the state file).
cache_inputs() {
  {
    cat "$ROOT/pnpm-lock.yaml" "$MOBILE/metro.config.cjs"
    echo "profile=${VERA_METRO_PROFILE:-}"
    printf '%s' "${EXPO_PUBLIC_DEV_TOOLS_SECRET:-}" | shasum -a 256
  } | cksum | cut -d' ' -f1
}

start_metro() {
  local inputs clear=()
  # The dev PDSs ask every dev sign-in and bot action for it
  # (services/backend/dev-tools.ts); Metro inlines it into the bundles it
  # serves to Vera Dev, and only to those (apps/mobile/plugins/build-environment.cjs).
  local EXPO_PUBLIC_DEV_TOOLS_SECRET
  EXPO_PUBLIC_DEV_TOOLS_SECRET="$("$ROOT/scripts/dev-tools-secret.sh")"
  PORT="$(free_port $((8100 + $(hash_of "$ROOT") % 800)))"
  inputs="$(cache_inputs)"
  if [ "$(cat "$STATE_DIR/metro-cache" 2>/dev/null)" != "$inputs" ]; then
    echo "dependencies or Metro config changed; clearing Metro's cache" >&2
    clear=(--clear)
  fi
  (
    cd "$MOBILE"
    export EXPO_PUBLIC_DEV_TOOLS_SECRET
    # VERA_METRO_PROFILE=1 serves a production bundle (minified, without
    # React's development checks) to the dev client, for measuring
    # performance as a release build would have it.
    local profile=()
    if [ "${VERA_METRO_PROFILE:-}" = 1 ]; then
      profile=(--no-dev --minify)
      export EXPO_PUBLIC_PROFILE_BUNDLE=1
    fi
    # A separate session survives the launching terminal/tool closing.
    # nohup alone leaves Expo in that terminal's process group.
    node - "$STATE_DIR/metro.log" "$PORT" "$ROOT/scripts/bench/metro-uncompressed-inspector.cjs" ${clear[@]+"${clear[@]}"} ${profile[@]+"${profile[@]}"} >"$STATE_DIR/metro.pid" <<'JS'
const { spawn } = require("node:child_process");
const { openSync, closeSync } = require("node:fs");
const [log, port, inspectorPreload, ...flags] = process.argv.slice(2);
const output = openSync(log, "w");
const env = { ...process.env, VERA_LOCAL_METRO: "1" };
if (flags.includes("--no-dev")) {
  env.NODE_OPTIONS = `${env.NODE_OPTIONS ?? ""} --require ${JSON.stringify(inspectorPreload)}`;
}
const child = spawn("npx", ["expo", "start", "--dev-client", "--port", port, ...flags], {
  detached: true,
  stdio: ["ignore", output, output],
  env,
});
child.unref();
closeSync(output);
console.log(child.pid);
JS
  )
  METRO_PID="$(cat "$STATE_DIR/metro.pid")"
  for _ in $(seq 1 60); do
    if curl -fsS "http://127.0.0.1:$PORT/status" 2>/dev/null | grep -q running; then
      echo "$inputs" >"$STATE_DIR/metro-cache"
      return
    fi
    sleep 1
  done
  echo "Metro did not start; see $STATE_DIR/metro.log" >&2
  exit 1
}

ensure_metro() {
  load_metro
  # A backend switch changes inlined env, so Metro starts fresh unless a
  # device is using it.
  metro_running || start_metro
  save_metro
}

stop_metro() {
  if [ -n "$METRO_PID" ] && kill -0 "$METRO_PID" 2>/dev/null; then
    # Only the Metro this script started, and its children.
    pkill -TERM -P "$METRO_PID" 2>/dev/null || true
    kill -TERM "$METRO_PID" 2>/dev/null || true
  fi
  METRO_PID=""
}

# Stops Metro if no device uses it any more; prints what happened.
release_metro() {
  local user
  for user in ios android phone-ios phone-android; do
    if [ -f "$STATE_DIR/$user" ]; then
      echo "Metro keeps running for $user"
      return
    fi
  done
  load_metro
  stop_metro
  rm -f "$STATE_DIR/metro"
  echo "Metro stopped"
}
