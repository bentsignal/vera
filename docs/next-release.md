# Next release: extra steps

One-off steps the next release needs on top of the normal flow in
[releasing.md](releasing.md). The `vera-release` skill requires working
through this file. Do every step in order, and check each one's **Verify**
before moving on. A step that fails or can't be done blocks the release; tell
Shawn instead of skipping it.

`pnpm release plan` lists these steps, and production builds and updates
refuse to run until `--next-release-done` confirms the ones due by then are
done. After the release, open a PR that removes the finished steps (leave
the heading and intro so the file stays in place for the next release).

Adding steps: any PR whose release needs something beyond `pnpm release`
adds a section here in that PR (see AGENTS.md → Releases).

## Give production its own secrets (dev no longer shares them)

**When:** before the production update or build, any time after this PR
merges. Dev already has its own storage zone, bug report repo, and dev
tools secret; these steps make sure nothing dev ever held still works on
production. Each one is a production change: do them in order, one at a
time, and verify each before the next. Run Convex commands from
`services/backend`.

### Reset the production storage zone's password

Dev used to upload with `vera-media`'s password. Reset it and give
production the new one straight away (uploads fail for the seconds in
between):

```sh
bunny api POST /storagezone/1962830/resetPassword
bunny api GET /storagezone/1962830 -o json   # the new "Password"
npx convex env set BUNNY_S3_SECRET '<new password>' --prod
```

**Verify:** send a photo in a conversation on production (Vera, the store
app): it uploads and shows for the other person. Dev uploads still work
too (they use `vera-media-dev`, which this doesn't touch).

### New GitHub token for production bug reports (Shawn)

Shawn makes it at github.com → Settings → Developer settings →
Fine-grained tokens; an agent can't.

1. A production token: only repository `bentsignal/vera`; Issues read and
   write, Pull requests read, Contents read. Set it:
   `npx convex env set GITHUB_TOKEN '<token>' --prod`.
2. The dev token (only `bentsignal/vera-dev-reports`) is already made and
   set on the shared dev deployment; nothing to do.
3. Delete the old token both used to share, and the first dev token
   (it could reach `bentsignal/vera` too, so it was never used).

**Verify:** on production, the support inbox still shows issue status
(`npx convex logs --prod` shows no GitHub 401s after a report). On dev,
send a bug report to Vera: it lands in `bentsignal/vera-dev-reports`, not
in `bentsignal/vera`.

### New web search key for production (Shawn)

Dev and production share one Parallel key, and Parallel keys are made in
its dashboard (platform.parallel.ai), which needs Shawn. Make a new key
for production and set it:
`npx convex env set PARALLEL_API_KEY '<key>' --prod`. The old key stays on
dev only.

**Verify:** on production, ask Vera something that needs a web search
(today's news): it answers with sources. `npx convex env get
PARALLEL_API_KEY --prod` and the same with `--deployment
perceptive-magpie-29` differ.

### Check production has no dev tools

```sh
npx convex env list --prod | cut -d= -f1 | grep -E '^DEV_TOOLS' || echo none
(cd apps/mobile && eas env:list --environment production | grep -c DEV_TOOLS)
```

**Verify:** the first prints `none`, the second `0`. No EAS environment
should hold `EXPO_PUBLIC_DEV_TOOLS_SECRET` (only Shawn's Metro gives it to
bundles).

## Media CDN: show only pictures, video, audio and PDFs in a browser

**When:** before the backend deploy (any time before is fine; it changes
nothing the app relies on).

From the repo root, with the bunny CLI logged in:

```sh
node infra/media-cdn/rules.mjs vera-media               # read the plan
node infra/media-cdn/rules.mjs vera-media --apply
bunny api POST /pullzone/6728657/purgeCache             # vera-media's id
```

It adds four edge rules to the `vera-media` pull zone (`media.vera.chat`):
no type guessing on any file, no scripts on any file but PDFs, and a
forced download for anything that isn't a picture, video, audio or PDF
(infra/media-cdn/README.md).
Tested on a throwaway zone before the PR, and already set on the dev zone
(`vera-media-dev`); the purge makes files already cached pick up the new
headers.

**Verify:** a photo in a recent message still shows in the app, and its
URL serves `content-security-policy: sandbox; default-src 'none'` and no
`content-disposition`:

```sh
curl -sI https://media.vera.chat/<path of a recent photo> | grep -i 'content-\|nosniff'
```

A PDF attachment's URL answers with no `content-disposition` and no
`content-security-policy`, and opens in a browser. Any other file (a
`.txt`, say) answers with `content-disposition: attachment`.

## Check the new upload limit after shipping

**When:** after the backend deploy and the update.

Every attachment now has one limit, 50 MB, and each account can upload
2 GB in any 24 hours. Nothing to set up; this is a check.

**Verify:** on production, send a PDF between 20 and 50 MB (it goes), and
pick a file over 50 MB (the app says "You can send files up to 50 MB"
when it's picked, before anything uploads).

## One account per phone at sign-up

Sign-up now asks each phone to prove which phone it is (Apple's
DeviceCheck on iPhone, Google Play Integrity on Android), and production
refuses a second account from the same phone. Older binaries can't send
that proof, so the check stays off on production until the store builds
that can are out. Background: `services/backend/sign-up-devices.ts`.

### 1. Check what's already set (done December 13)

Already on production; nothing to do but check before the deploy:

- `SIGN_UP_DEVICE_CHECK=off`, so today's binaries can still sign up until
  step 5.
- Apple: `APPLE_TEAM_ID` (39K6A9FP99), `DEVICECHECK_KEY_ID`, and
  `DEVICECHECK_PRIVATE_KEY`, from a setup key that step 2 replaces.
- Google: Play Integrity is linked to Cloud project `vera-c5690`, and the
  `play-integrity` service account's key is in
  `PLAY_INTEGRITY_SERVICE_ACCOUNT`.

**Verify:** from `services/backend`,
`npx convex env get --prod SIGN_UP_DEVICE_CHECK` prints `off`, and
`npx convex env list --prod | grep -cE '^(APPLE_TEAM_ID|DEVICECHECK_|PLAY_INTEGRITY_)'`
prints 4 (it counts names; don't print the values).

### 2. Replace the DeviceCheck key before production uses it (Shawn, or Codex in the Apple Developer site)

**When:** before step 5. Required: the key set on December 13 was for
setting up and testing, and production starts on a fresh one.

1. developer.apple.com → Certificates, Identifiers & Profiles → Keys →
   **+**. Name it "Vera DeviceCheck production", tick **DeviceCheck**,
   Continue, Register, download the `.p8`, and note its Key ID.
2. From `services/backend`, with the `.p8` path in `KEY_FILE` and the new
   ID in `KEY_ID` (the key goes in on stdin, never as an argument):

   ```sh
   npx convex env set --prod DEVICECHECK_PRIVATE_KEY < "$KEY_FILE"
   npx convex env set --prod DEVICECHECK_KEY_ID "$KEY_ID"
   ```

   Then delete the `.p8` (a new key can always be made).

3. Back in Keys, revoke the old key, `369A4J7CK2`. Only after step 2 is
   set: once it's revoked, Apple refuses anything signed with it.

**Verify:**

- `npx convex env get --prod DEVICECHECK_KEY_ID` prints the new ID, not
  `369A4J7CK2` (the ID isn't secret; never `env get` the private key).
- Keys on developer.apple.com lists `369A4J7CK2` as revoked, or not at
  all.
- After step 5, the first test sign-up works. A key Apple doesn't accept
  shows as "Try again in a few minutes" in the app and
  `sign-up refused: DEVICE_CHECK_UNAVAILABLE … DeviceCheck 401` in
  `npx convex logs --prod`.

### 3. Dev deployments keep the setup key

The isolated test backend for this PR has the setup key too. It stops
working once step 2 revokes it, which is fine: dev deployments leave the
check off unless told otherwise. To test the check on a dev deployment
later, set a current key there the same way (without `--prod`).

### 4. Store builds on both platforms

**When:** with this release. The device proof is native code
(`apps/mobile/modules/device-proof`), so it reaches people only in a store
build: `pnpm release build production` and
`pnpm release build production --android`, then TestFlight as usual.

### 5. Turn the check on

**When:** once both store builds are available in TestFlight and Play
internal testing, and step 2 is done.

```sh
npx convex env remove --prod SIGN_UP_DEVICE_CHECK
```

(Unset means on in production.) People on older binaries who try to
create an account are told to update Vera.

**Verify:** on Shawn's iPhone with the new TestFlight build, create an
account (it works: phones aren't counted for accounts made before this),
then try a second: "This phone already has a Vera account." Check the
same on his Android phone with the Play build. For later test accounts,
let a username past for a day:

```sh
npx convex run --prod signUpDevices:allow '{"username":"<name>"}'
```

If sign-ups fail for everyone, `npx convex logs --prod` shows why
("sign-up refused: …"); `SIGN_UP_DEVICE_CHECK=off` turns it back off.

## DNSSEC for vera.chat: Shawn decides whether to move its DNS

**When:** before shipping, confirm with Shawn whether to defer DNSSEC or
move DNS. This does not block preparing internal builds.

The app now looks up every server's `_pds` record with two DNS resolvers
(Cloudflare and Google) and believes it only when they agree. That works
today: both return the same vera.chat record. DNSSEC would also make
those answers signed (`"AD":true`); right now they're unsigned
(`"AD":false`).

vera.chat's DNS is on Vercel (`ns1.vercel-dns.com`, `ns2.vercel-dns.com`),
and Vercel doesn't support DNSSEC on its nameservers, with no timeline
(Vercel staff, January and April 2026:
https://community.vercel.com/t/enabling-dnssec-for-domains-purchased-through-vercel/32427/8).
Turning it on means moving vera.chat's DNS to a provider that signs zones
(such as Cloudflare or bunny.net), then adding the DS record at the
registrar. That's Shawn's call: don't move DNS or change any records
without his go-ahead. Until he decides, leave this section here.

**Check that nothing changed** (both still agree, still unsigned):

```sh
curl -s "https://dns.google/resolve?name=_pds.vera.chat&type=TXT"
curl -s -H 'accept: application/dns-json' \
  "https://cloudflare-dns.com/dns-query?name=_pds.vera.chat&type=TXT"
```

**If Shawn approves a move:** copy every vera.chat record from Vercel to
the new provider first, turn on DNSSEC there, switch the nameservers at
the registrar, add the DS record, and verify both commands above show
`"AD":true` and the same `_pds` record. Then sign in to Vera on a phone
and open a conversation: it still loads.

## Inbox paging: check the inbox order filled in (after the backend deploys)

**What:** The backend adds a stored inbox order per person
(`inboxEntries`, .plans/inbox-paging.md). It fills itself in for existing
conversations after the deploy, starting with the first message anyone
sends; nothing to run. Until it finishes, inboxes are listed the old way.

**When:** Right after `pnpm release` deploys the backend to production.

**Verify:** A few minutes after the deploy (once someone has sent a
message), from `services/backend`:

```sh
npx convex data --prod --component messages sequencing
```

shows a row with key `inboxFill` and `done: true`, and

```sh
npx convex data --prod --component messages inboxEntries --limit 5
```

lists rows. If `inboxFill` isn't there after 15 minutes, send any message
in the app (that starts it) and check again. If it's there with
`done: false` for over 30 minutes, tell Shawn: inboxes still work, the
old way, but the fix isn't in effect.
