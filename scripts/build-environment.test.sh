#!/usr/bin/env bash
# Run release and rotation entry points against a throwaway checkout with
# fake Git, EAS, and Convex commands. Never read a developer's cache.
set -euo pipefail
scripts="$(cd "$(dirname "$0")" && pwd)"
node="$(command -v node)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export HOME="$tmp" PATH="$tmp/bin:/usr/bin:/bin"
export VERA_DEV_TOOLS_SECRET_FILE="$tmp/cache"
mkdir -p "$tmp/bin" "$tmp/apps/mobile" "$tmp/services/backend"
cd "$tmp"
cat >bin/git <<'SH'
#!/bin/bash
case "$*" in
  *--show-toplevel) echo "$HOME" ;;
  *--sort=-creatordate) echo "binary" ;;
  *--format=*) echo "runtime: test" ;;
  fetch*|status*|rev-parse*) ;;
  *) exit 1 ;;
esac
SH
cat >bin/openssl <<'SH'
#!/bin/bash
[ -z "${FAIL_RAND:-}" ] || exit 1
printf '%064d\n' 1
SH
cat >bin/npx <<'SH'
#!/bin/bash
case "$*" in
  "convex env set DEV_TOOLS_SECRET --deployment "*)
    [ "$#" = 6 ] || exit 1
    cat > "$HOME/stdin" ;;
  "convex env get DEV_TOOLS_SECRET --deployment "*) cat "$HOME/stdin" ;;
  "expo export "*) exec check-env export ;;
  *) exit 1 ;;
esac
SH
cat >bin/eas <<'SH'
#!/bin/bash
set -eu
[ "$1" = update ]
exec check-env update
SH
cat >bin/check-env <<'SH'
#!/bin/bash
set -eu
[ -z "${EXPO_PUBLIC_DEV_TOOLS_SECRET+x}${DEV_TOOLS_SECRET+x}${VERA_LOCAL_METRO+x}${EXPO_PUBLIC_PROFILE_BUNDLE+x}" ]
echo "$APP_VARIANT/$EXPO_PUBLIC_VERA_DOMAIN" > "$HOME/$1"
# Stop before the script would tag or publish anything.
exit 1
SH
chmod +x bin/*

if FAIL_RAND=1 bash "$scripts/dev-tools-secret.sh" --rotate >out 2>err; then exit 1; fi
[ ! -e stdin ]
bash "$scripts/dev-tools-secret.sh" --rotate >out 2>err
cmp stdin <(printf '%064d' 1)
cmp cache <(printf '%064d\n' 1)
[ ! -s out ]
if grep -qFf cache err; then exit 1; fi

echo 'const RUNTIME_VERSION = { ios: "test", android: "test" };' >apps/mobile/app.config.ts
export APP_VARIANT=development VERA_LOCAL_METRO=1 EXPO_PUBLIC_PROFILE_BUNDLE=1
export EXPO_PUBLIC_DEV_TOOLS_SECRET=dummy DEV_TOOLS_SECRET=dummy
for channel in internal production; do
  rm -f update
  if "$node" --experimental-strip-types "$scripts/release.ts" ota "$channel" test >out 2>err; then
    exit 1
  fi
  if [ "$channel" = internal ]; then
    grep -qx 'development/dev\.vera\.chat' update
  else
    grep -qx '/vera\.chat' update
  fi
done

# With a backend deploy the production bundle is exported before EAS runs.
if "$node" --experimental-strip-types "$scripts/release.ts" ota production test --with-backend >out 2>err; then
  exit 1
fi
grep -qx '/vera\.chat' export
