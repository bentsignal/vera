# Releasing the mobile app

Merging to `main` ships nothing. The one exception is the shared dev
deployment (`dev.vera.chat`): a PR that changed the backend pushes main's
backend there right after it merges (`pnpm release backend dev`; see
AGENTS.md → Feature workflow). Shawn decides when to release; an agent runs
the release with the `vera-release` skill and
`pnpm release <command>` (`scripts/release.ts`).

## Binaries, channels, and runtimes

| Binary           | App      | Built with                              | PDS             | Update channel | Who has it                                      |
| ---------------- | -------- | --------------------------------------- | --------------- | -------------- | ----------------------------------------------- |
| Store build      | Vera     | `production` (App Store signing)        | `vera.chat`     | `production`   | TestFlight (Team, Friends), later the App Store |
| Play build       | Vera     | `production` (app bundle, Play signing) | `vera.chat`     | `production`   | Play internal testing ("Vera testers")          |
| Private preview  | Vera     | `preview` (ad hoc iOS, signed APK)      | `vera.chat`     | `preview`      | Shawn only, installed from an install page     |
| Internal build   | Vera Dev | `eas.json` `internal` (Release, ad hoc) | `dev.vera.chat` | `internal`     | Shawn's iPhone, for the release test            |
| Android internal | Vera Dev | `internal` (APK)                        | `dev.vera.chat` | `internal`     | Shawn's Android phone, the same                 |
| Dev client       | Vera Dev | `development` (`scripts/phone.sh`)      | worktree's      | none           | Shawn's phones between releases                 |

Vera and Vera Dev are separate apps (`chat.vera.app`, `chat.vera.app.dev`;
see [apps/mobile/README.md](../apps/mobile/README.md#vera-dev)), so Shawn's
phone keeps the TestFlight app on production through a release test. Vera
Dev holds one binary at a time. An internal build installs over the dev
client and keeps its sign-in, and after the release Shawn reinstalls
main's dev client from its link (`scripts/phone.sh main`, or
`scripts/phone.sh --android main`). Internal builds also check update and
channel behavior, which a dev client can't show.

Android testers use Google Play internal testing
([android.md](android.md#getting-builds-to-android-testers)). They join
from the opt-in link after Shawn adds them to the "Vera testers" list in
Play Console (Test and release → Internal testing → Testers), and new
builds arrive through the Play Store. Over-the-air updates reach them too:
`pnpm release ota production` publishes for every platform whose latest
production binary has the current runtime. Play re-signs builds with
Google's key, whose SHA-256 is in the passkey variables and
`assetlinks.json`.

TestFlight and the App Store run the same binary: Apple promotes a TestFlight
build to the App Store, so there is one store profile and one production
channel.

Private production tests use `eas build --local --profile preview`, then
`scripts/install-page.sh` with its fourth argument `production`, so its
page names Vera and explains the replacement. This profile inherits
production configuration,
uses an empty, separate preview update channel, and submits to no store.
It can build the integration branch before Shawn approves merging it.

The iOS preview uses the production bundle ID and signing team. Install it
over TestFlight without deleting Vera to keep its app data and keychain;
reinstall from TestFlight to return. Android's APK uses EAS's production
key, while Play uses Google's key, so switching in either direction needs
uninstalling Vera and signing in again. Check the APK certificate against
the live passkey and invite-link association files before distributing it.

## Runtime versions

Each binary accepts over-the-air updates (EAS Update, `expo-updates`) only
for its **runtime version**: the platform's `RUNTIME_VERSION` in
`apps/mobile/app.config.ts`, which we set by hand. The goal is that everyone
runs the newest JavaScript, matched to the newest backend, and only native
changes wait for a store build. So the runtime version says which native
API the JavaScript needs, not what native code a binary has:

- **Native change, compatible** (most of them): Swift or Kotlin fixes and
  polish, or a new native feature the JavaScript checks for before using.
  The runtime version stays. Every binary on it keeps getting every update,
  and the native change reaches people in the next store build. A
  release with native changes waiting ships the update and the store
  build together, unless Shawn holds the store build back.
- **New runtime**: the JavaScript needs native code older binaries don't
  have, and can't check for it. That's a new native module, prop, event,
  or method the JavaScript calls unconditionally; native code that
  requires a field older JavaScript doesn't send; a new native dependency
  the JavaScript imports; a config plugin, or plugin options, that the
  JavaScript relies on; a new iOS permission string (calling the API
  without its string crashes iOS). The PR raises that platform's runtime version (`ios-2`,
  `ios-3`, …; the first values are iOS build 12's and Play build 9's
  fingerprints). Older binaries then stay on the last update for their
  runtime until people install the new store build, so prefer keeping a
  native feature optional over raising it.

Keep new native features optional: the native side reports what it can do,
and the JavaScript checks before using it. The message list does this
(`NativeSupport` in `apps/mobile/src/features/native-list/contract.ts`: a
contract version, the row kinds and blocks it draws, and a `features`
list); follow it for new native modules. An older binary on the same
runtime then simply goes without the feature.

Every PR's release notes say "Native change: no", "yes, compatible", or
"yes, new runtime". CI checks the line: the Mobile fingerprint workflow
fails a PR that changes the native fingerprint but says "no", and the
Release steps check requires "yes, new runtime" exactly when the PR raises
`RUNTIME_VERSION` (labeled "⛔ New Runtime"). Whether a native change is
compatible is a judgment CI can't make, so make it carefully: before
saying "yes, compatible", run this JavaScript on a dev client built
without the native change (check out the native files from main, then
`scripts/sim.sh up`), or reason through each call into native.

The **native fingerprint** (`expo-updates fingerprint:generate`, configured
by `apps/mobile/fingerprint.config.cjs`) still hashes everything native.
Dev clients are built and cached by it (`scripts/sim.sh`,
`scripts/phone.sh`), store build tags record it, and `pnpm release plan`
compares it to say whether native changes are waiting for a store build.
It skips the runtime version itself, so raising one rebuilds no dev
client. What moves it: native dependencies, patches, config plugins and
their options, the notification service extension's Swift
(`plugins/notification-service`, added in `fingerprint.config.cjs`; it
counts for Android too), and the shared parts of `app.config.ts`. The
other platform's section (`ios: {}` or `android: {}`) doesn't count, and
`eas.json` is excluded, so editing build profiles never needs a build.
Check it before and after a native change:
`VERA_NOTIFICATION_EXTENSION=1 pnpm exec expo-updates fingerprint:generate --platform ios`
in `apps/mobile`.

Fingerprints differ between macOS and Linux. Builds and updates both run on
Shawn's Mac, so they match. CI's "📱 Native Change" label compares the PR's
base and head on Linux, which is consistent within that one run.

Until October 26, 2026 the runtime version was the fingerprint
(`policy: "fingerprint"`), so any native change cut every older binary off
from updates. Binaries from then (iOS build 12 and earlier, Play build 9
and earlier) declare their fingerprint as their runtime, which is why the
first set values are those hashes. Their tags have no `fingerprint:` line,
so `plan` can't say whether native changes are waiting since them; read the
merged PRs' "Native change" lines.

### When an update goes in

The app checks for an update on every launch, every return from the
background, and every minute in the foreground
(`apps/mobile/src/features/updates`).

A launch waits for its update, so it opens on the latest one (a new install
from TestFlight or the store may be dozens of updates behind):

- The splash stays up while it checks and downloads. With no update, or one
  that lands within 1.5 seconds, the app opens (restarting into the update
  first, behind the same blank screen).
- Past 1.5 seconds, "Updating Vera…" shows, for at least a second, until the
  app restarts into the update.
- Nobody gets stuck there. After 15 seconds it offers "Continue Without
  Updating". It opens the app by itself if the check or download fails or
  goes 10 seconds without progress, and after 60 seconds whatever happens.
  The update then goes in like any other, below.

Coming back from the background never waits. An update found then, or one a
launch gave up on, downloads without showing anything and restarts the app
behind a splash-colored screen, on the screen it was on:

- at once, if the update is ready within about 3 seconds of opening;
- otherwise at the first quiet moment: 10 seconds with no touches, the
  keyboard down, and no photo or video open. Someone typing, scrolling, or
  watching a video is never interrupted; someone reading sees a blink.

It never restarts while a message is sending or failed, or a change is still
on its way to a server, since a restart would lose them. A launch always
starts on the newest downloaded update. So within about a minute of an
update going out, every open app has it.

### Breaking backend changes

A backend change should keep working with the app before it (new fields
optional, old requests still accepted), because open apps run the old code
against it until their update lands. When one can't, its PR raises
`BREAKING_VERSION` in `services/backend/breaking-version.ts` by one. The
backend serves that number as a live query (`release.breakingVersion`), and
the app compiles in the number it was built with. The moment a deploy with
a higher number goes live, every open older app covers the screen with
"Updating Vera…", looks for its update every 2 seconds, and restarts into
it as soon as it's downloaded, whatever the person was doing. If no update
comes within 3 minutes (a binary too old for any over-the-air update), the
cover says to get the new version from TestFlight or the Play Store. Dev
clients only log a warning, since they can't update themselves and every
worktree shares the dev PDS; a worktree behind on it merges main.

So the update has to be out seconds after the deploy:
`pnpm release ota production "<notes>" --with-backend` builds the update,
deploys the backend, and publishes the update straight after, about 15–20
seconds of "Updating Vera…" for anyone in the app. `pnpm release plan`
says when the number went up.

### Native-list update policy

The October 25 native-list release uses voluntary store updates. Keep
`OUTDATED_RUNTIMES` empty unless Shawn explicitly approves a different policy.
Old binaries retain their React Native list and compatible server access;
new native binaries use their own runtime and cannot reach old binaries as
an OTA. No old-runtime gate prelude or automatic deny-list activation is
required. A future forced-update rollout needs its own approval and runtime
review. The release kept `BREAKING_VERSION` at 3.

The native list is now the app's only message list: the React Native list
and its Settings → Experimental switch are removed. Binaries from before
the native-list release (iOS build 9, Android build 6) keep the React
Native list in the JavaScript they already have: they're on an older
runtime, so newer JavaScript never reaches them. The detailed acceptance and deferred Android camera preview cosmetics
are recorded in
[the native-list release record](../.plans/native-list-release-20261025.md).

## Release history in git

Every release is an annotated tag on the commit it shipped, with the runtime
in the message (and, for builds, the native fingerprint):

- `mobile/build/<n>`: iOS store build `n` uploaded to App Store Connect.
- `mobile/internal/<n>`: an iOS internal build.
- `mobile/android/build/<versionCode>` and `mobile/android/internal/<versionCode>`:
  the Android equivalents (Play build and internal APK). Builds 3 and 4
  were production APKs; Play builds start at 5.
- `mobile/ota/<channel>/<yyyymmddThhmmss>` (UTC): an update, with its EAS
  update group and, per platform, the runtime and the update ID the app
  shows in More → About (`ios-update:`, `android-update:`).
- `backend/deploy/<yyyymmddThhmmss>`: a production Convex deploy
  (`pnpm release backend production`).

"Changes since the last release" means the merges since the newest
`mobile/build/*`, `mobile/android/build/*`, or `mobile/ota/production/*` tag. `pnpm release plan` prints
them; per platform, whether the release can go over the air (the runtime
version equals the last store build's) and whether native changes are
waiting for a store build (the fingerprint differs from that build's); and
whether the backend (including `pnpm-lock.yaml`) changed since the last
production deploy.

`mobile/build/5` (TestFlight build 5, the first one) predates `expo-updates`,
so the first release after it is a store build.

## The flow

[next-release.md](next-release.md) lists one-off steps the next release
needs beyond this flow (extra deploys, setup, checks after shipping). PRs
add them as they merge; the "Release steps" CI check makes every PR say
whether it has any. `pnpm release plan` prints them, production builds and
updates refuse to run until `--next-release-done` confirms them, and after
the release a PR removes the finished steps.

1. **Plan.** On an up-to-date `main`, run `pnpm release plan`. Write the
   release notes from the merged PRs. Each change was already tested on
   Shawn's phone in its worktree before it merged, so the test list covers
   only what merging could have broken: places where the changes overlap
   or interact (shared files and screens, the same flow from two ends,
   backend changes against the app and against old app versions, native
   changes together in one store build, and this JavaScript on binaries
   without the native changes waiting for a store build). The agent runs
   that list itself
   first, in the iOS simulator and Android emulator, and fixes what fails.
   Then it sends Shawn the notes, what it checked (with evidence), and the
   steps left for him: what a simulator can't settle.
2. **Security audit.** Before every release, Mythos (`claude-mythos-5-2`)
   audits everything changed since the last release (app and backend; the
   `vera-release` skill has the range and the prompt). Every finding is
   settled before shipping: fixed in a merged PR, or Shawn decides it isn't
   a problem. An unsettled finding blocks the release. Findings stay out
   of the public repo until they're fixed.
3. **Test on internal builds.** Push `main`'s backend to the shared dev
   deployment (`pnpm release backend dev`; usually already current, since
   backend PRs push it when they merge), then build `main` for both of
   Shawn's phones (`pnpm release build internal`, then `--android`; about
   20 to 30 minutes for the pair) and send him the install pages. An
   internal build bundles its JavaScript like the store build, so launch
   times, animations, and notification opens match what people get, and
   Shawn's notes on load times are the baseline for the next release
   test. A dev client loads its JavaScript from Metro and runs slower.
4. **Shawn tests** the steps left for him, plus his own quick use of the
   app, and approves, or asks for fixes. Every fix lands on `main`. A
   JavaScript fix reaches the internal builds over the air
   (`pnpm release ota internal "<summary>"`); a native fix needs new
   internal builds. Then back to step 1.
5. **Ship.**
   - If the backend changed, ship it together with the app:
     `pnpm release ota production "<notes>" --with-backend` deploys it
     between building and publishing the update, so open apps wait seconds
     for code that matches it. Old app versions keep talking to it, so
     backend changes must stay compatible with them, or raise the breaking
     version (above). With no app changes,
     `pnpm release backend production` deploys it alone.
   - OTA: `pnpm release ota production "<notes>"`. TestFlight and App Store
     users get it the next time they open the app, Shawn included, so his
     check of the real app comes after it's out; a bad update is rolled
     back.
   - Store: `pnpm release build production` (release Xcode, uploads to App
     Store Connect), then `pnpm release testflight <build> <notes.md>`. The
     Team group gets the build at once; Friends get it after Beta App
     Review. On Android, `pnpm release build production --android` builds
     an app bundle and submits it to Play internal testing, where testers
     get it with no review.
   - **A release includes the store builds.** When native changes are
     waiting but the runtime didn't change, the update goes out to
     everyone, and the store build for each platform with native changes
     waiting (the same JavaScript plus the native changes) ships in the
     same sitting, under the same go-ahead, unless Shawn holds it back.
     Both are on the same runtime, so every later update reaches the old
     binaries and the new build alike. Only a raised runtime makes a store build required:
     then `plan` says so, and the update reaches only the new build.
   - After it's out, Shawn reinstalls main's dev clients for feature work
     (`scripts/phone.sh main`, `scripts/phone.sh --android main`).
6. **App Store**, only when Shawn says so: `pnpm release appstore <build>`
   submits the TestFlight build for App Review. The first submission needs
   the store listing filled in first (see the skill).

## Versions

`version` in `app.config.ts` is the marketing version (0.1.0). Build numbers
increment on their own (EAS remote versioning, shared by internal and store
builds, counted separately for Vera and Vera Dev). Bump the version with a PR
after a version is released on the App Store, because Apple closes that
version to new builds. The runtime version (above) is independent of both.
