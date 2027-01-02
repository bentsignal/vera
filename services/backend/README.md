# Vera backend

This is the thin PDS host used by Vera. Its complete plugin installation is the
single declaration in `convex/convex.config.ts`:

```ts
export default definePdsApp({
  auth: pdsAuth,
  plugins: [accounts, messages],
});
```

`pdsAuth` is the shared Better Auth adapter declaration. It installs the
Better Auth Component, supplies the federation plugin to Vera's otherwise
normal `betterAuth({...})` configuration, and contributes public auth metadata
to PDS discovery without repeating it in the HTTP router.

Messages explicitly requires Accounts. The app definition fails type-checking
if that dependency is absent or incompatible. No custom development or deploy
command is required; this is a normal Convex app definition.

The browser-facing API is derived from that same app declaration:

```ts
import { definePdsApi } from "@decentralized-convex/client";
import { protocolsFromPdsApp } from "@decentralized-convex/server";

import app from "./convex/convex.config";

export const protocols = protocolsFromPdsApp(app);
export const pds = definePdsApi(...protocols);
```

Applications consume it through `@vera/backend/pds`; adding or removing a
plugin changes the client API without editing this stable module. The public
discovery manifest derives its capability list from this same `protocols`
tuple, so it cannot drift from the installed app.

The root exposes Better Auth plus one generic PDS query and mutation. Message
schema and behavior live entirely in `@decentralized-convex/messages`; account
profiles live in `@decentralized-convex/accounts`.

Better Auth is Vera's current authentication choice through
`@decentralized-convex/auth-better-auth`; other hosts can supply adapters for
their own auth system. Convex requires Component imports to be written directly
in `convex.config.ts`, so the Better Auth Component is installed there through
`components` rather than through the adapter.

## Accounts and sign-in

Passkeys are the only credential. Sign-up is open: it sends the username as
the passkey registration `context`; the server checks it when issuing
registration options, checks again after the passkey is verified, then creates
the account and starts a session.

### Sign-up limits

Sign-up starts and finishes each allow a burst of 30 across the PDS and
refill at six per minute. Each address gets five attempts per step and
recovers one per minute. Federation exchanges allow a burst of 120 and
refill at two per second, with a separate burst of 30 per home domain
and one more per second. These budgets persist across requests. The
shared limits apply regardless of the address, domain or device supplied.

Each iPhone or Android user profile can sign up one account
(`SIGN_UPS_PER_DEVICE`, up to 3). The app sends a proof with the sign-up context
(`apps/mobile/modules/device-proof`), and both steps check it before the
passkey is made and before the account is created (`sign-up-devices.ts`,
`convex/signUpDevices.ts`):

- **iPhone:** a DeviceCheck token. Apple keeps two bits per phone for Vera
  that outlast reinstalls; they count its sign-ups. Needs `APPLE_TEAM_ID`,
  `DEVICECHECK_KEY_ID`, and `DEVICECHECK_PRIVATE_KEY` (a `.p8` key with
  DeviceCheck enabled).
- **Android:** a Play Integrity token, whose nonce ties it to the phone's
  Android ID and the username. Google decodes it and must say it's Vera
  from Play on a real, unmodified phone; the PDS counts sign-ups by the
  hashed [Android ID](https://developer.android.com/reference/android/provider/Settings.Secure#ANDROID_ID).
  It survives reinstalling Vera with the same signing key in the same
  user profile. Other profiles on that phone have different IDs, and a
  profile or factory reset can give a new ID. Needs
  `PLAY_INTEGRITY_SERVICE_ACCOUNT`, a service account key from the Cloud
  project linked in Play Console.

`SIGN_UP_DEVICE_CHECK` is `required` or `off`. Unset, it's off on dev
deployments (`DEV_TOOLS=true`, since simulators, emulators, and dev builds
can't pass) and required everywhere else. Set the keys with the value on
stdin, never as an argument: `npx convex env set DEVICECHECK_PRIVATE_KEY <
AuthKey.p8`.

Apple keeps each phone's bits per environment and shares them across all
of a team's apps. Production asks only Apple's production host (store,
TestFlight, and internal builds), so a development-signed dev client is
refused there ("Vera couldn't confirm this phone"). Dev deployments ask
only the development host. Neither ever falls back to the other.

On dev deployments, including the shared one that internal builds use:

- **Check off (the default):** sign-up works as before on every build. The
  app still asks for a proof (up to 10 seconds) and sends it if it gets
  one; the PDS ignores it and counts nothing.
- **Check on** (`SIGN_UP_DEVICE_CHECK=required`): a dev deployment asks
  only Apple's development host. A development-signed dev client is
  counted there, apart from the store app. Internal and TestFlight builds
  carry production tokens, so they're refused ("Vera couldn't confirm this
  phone") and their real count never changes. Android: Vera
  Dev isn't installed from Play, so Google never vouches for it and it's
  refused the same way; Android counts live only in that deployment.
- Simulators and emulators send no proof: refused with the check on,
  through with it off.

So the safe way to watch the check refuse a second account before
release is a dev client on an iPhone against an isolated backend with the
check on. Android's full check can only be seen with the Play build. A refusal comes back as
`DEVICE_PROOF_REQUIRED` (no proof: an older binary), `DEVICE_LIMIT`,
`DEVICE_PROOF_INVALID`, or `DEVICE_CHECK_UNAVAILABLE` (Apple or Google
didn't answer; sign-ups wait rather than skip the check). For a test
account on a phone that already has one, let its username past for a day:

```sh
npx convex run signUpDevices:allow '{"username":"shawn2"}'
```

### Reserved usernames

Usernames that look official are reserved: `DEFAULT_RESERVED_USERNAMES` from
`@decentralized-convex/address` (`admin`, `help`, `support`, `security`, and
so on) plus Vera's own (`vera`, `vera_support`, ...) in `convex/auth.ts`. The
check ignores case, dots, dashes, underscores, and trailing digits, so
`Help_Desk2` is reserved too, and a reserved name fails with
`USERNAME_TAKEN`. Nobody can sign up with one. Accounts that need one, such as
`vera`, are created on the server (`npx convex run vera:setup`).

Accounts that speak for Vera, such as `vera@vera.chat`, can be marked
affiliated. The app then shows a verified check next to their names, and
tapping it explains that the account is an official account of the domain.
Only accounts on this deployment's `FEDERATION_DOMAIN` can be affiliated.

```sh
npx convex run affiliations:add '{"address":"vera@vera.chat"}'
npx convex run affiliations:remove '{"address":"vera@vera.chat"}'
npx convex run affiliations:list
```

## Visitors

An account of another PDS can sign in here as a visitor
(`/api/auth/federation/exchange`) to read this PDS's members' messages in
conversations they share. Its address must be in the protocol's format, and
each sign-in assertion is accepted once (remembered in Better Auth's
`verification` table until it expires). The router marks a visitor's
identity with its home domain (`identity.home`, from `FEDERATION_DOMAIN`),
and visitors get less than this PDS's own accounts:

- No assistant: Vera and the other assistants answer this PDS's own
  accounts only (`assistantHook.ts`).
- No link previews fetched for them (their own server does that).
- Profiles, notification devices and preferences, read state, typing and
  preview prefetches stay on the account's home PDS.
- Messages, edits, reactions, invitations and conversation or membership
  changes share one allowance per account (30 at once, refilling 30 a
  minute). Each visitor's shared writes also count against a ceiling for
  their whole server of 300 at once, refilling 300 a minute
  (`send-limits.ts`). Check or clear one with
  `npx convex run sendLimits:domainStatus '{"domain":"example.com"}'` and
  `sendLimits:domainReset`.

## Self-hosting

The server fetches addresses other people choose: link previews, and
another PDS's manifest and keys when its accounts sign in as visitors
(`fetchPublic` in `@decentralized-convex/address`). It refuses private,
loopback, and link-local addresses, ports other than 80 and 443, and checks
every redirect and each name's DNS answer before fetching. Convex's runtime
has no DNS lookup of its own, so the name is looked up over DNS over HTTPS
and `fetch` then looks it up again by itself: a name whose answer changes in
between can still reach a private address. If you run the Convex backend
yourself, also block its outgoing traffic to private networks (and to your
cloud's metadata address, `169.254.169.254`) in your firewall.

## Vera, the assistant

`vera@<account domain>` is a verified account that answers direct messages
with a model: short, direct answers in plain text. It remembers how each
person wants it to answer when they ask it to (`botNotes`), searches the
web through Parallel (`webSearch.ts`), and remembers the whole conversation
(`memory.ts`).

It also takes bug reports and ideas for the app (`supportAgent.ts`). It
asks for what's missing (what happened, where, how to repeat it, a
screenshot), then checks GitHub (`supportLookup.ts`): it reads every open
issue's title and compares by meaning, plus open and closed issues and
merged fixes matching any of its keywords, and follows a match instead of
filing a duplicate. Keywords alone missed the same bug in other words
(#350 duplicated #343: "reconnecting" against "retry"). Only when nothing
matches does it tell them, in its own words, in the same message as its
question, that reports are posted publicly without their name or personal
details: a reply marked `notice`, which has to say "public". Once they've
answered, `file_bug_report` is offered, and it files an anonymized GitHub
issue labeled "user report" with the app version and device the app
reported. A reply that says a report went to the team when it filed and
followed nothing is sent back to be rewritten once (Haiku and Kimi both
claimed to have filed reports they hadn't; so is one promising word on a
fix to someone who follows no report). Screenshots never
go in an issue: Vera describes what they show in words, without personal
details. A cron (`crons.ts`, every 10 minutes) follows each issue and tells
the reporter, in plain words, when it's picked up (assigned), being worked
on (an open PR that says `Fixes #N`), fixed (merged), and out: "live now"
when an over-the-air update or backend deploy shipped it, or "update it
from TestFlight or the App Store" (Google Play on Android, from the OS
their app reported) when it took a store build. A PR labeled "📱 Native
Change" only counts as out once that phone's store build has it. People who
say they're developers also get the links, as a reply in the update's
thread so the link preview stays out of the chat. See the `support-inbox` agent
skill for the operator commands.

Until October 2026 bug reports went to a separate account, Vera Support
(`support@<account domain>`). `npx convex run mergeSupport:run` moves each
person's conversation with it into their conversation with Vera and
deletes the support account (`convex/mergeSupport.ts`).

Assistants text like people: usually one short message, two when it helps,
at most 3 per reply, spaced 1.2 to 4 seconds apart by length. They don't
have to reply every time: when a conversation seems over, or the person
clearly has more to say, the model can send nothing (`stay_quiet`). A reply
waits while the person is typing (rechecking every few seconds, for up to
30), so a follow-up gets answered with the first message. The last thing
the model reads before answering lists its current tools, so what it said
about itself earlier in a chat (before a tool existed) can't override them.

Vera's web search uses Parallel's Search API in fast mode ($1 per 1,000
searches), which returns short excerpts chosen for the question, capped so
little text reaches the model. One search per reply (a second only when the
first finds almost nothing). Results are kept a day
for follow-up questions and cleared by a daily cron. In testing, an answer
that searched cost about 1.3¢ and one that didn't about 0.4¢.

Vera's memory: every exchange (2 messages) becomes a passage with an
embedding (OpenAI text-embedding-3-small at 512 dimensions, through the
gateway), in Convex vector search. Before each reply, the closest distinct
passages older than the messages it sees (similarity 0.25 or more, up to 3) are added after the conversation, oldest first, so a fact that changed reads
in order; `search_memory` looks further. Editing or deleting a message
rebuilds its passage. In benchmarks on 320- and 500-message conversations
with facts that changed (a budget, a move, a new job), it answered 35 of 35
recall questions correctly, including saying it didn't know things that
were never said. Passages of 10 and 4 messages matched worse, and larger
embedding models didn't do better.

Photo-only messages skip the automatic memory lookup because there is no
text to embed. The model still sees the photo and the recent conversation.
Empty or whitespace-only memory searches return no matches without calling
the embedding provider.

`npx convex run usage:summary '{"bot":"vera"}'` totals what replies cost
(tokens, dollars, searches), from the gateway's own numbers, how much of
the input came from the prompt cache (`cacheHitRate`), and how often a
reply's instructions or tools changed since the one before it in its
conversation (`cachedPartChangeRate`; see "Keeping replies cheap" below).

### Calling Vera into other conversations

Anyone can @mention Vera in a group, a channel, or a direct message with
someone else (the app's mention picker lists it everywhere), and Vera
answers that message in a thread on it (`convex/summons.ts`,
`summonReply.ts`, `summonPrompt.ts`). It never answers in the chat
itself. It isn't a member: the messages plugin's assistant functions let
it read what the caller can see before their message and answer it (see
its README, "Assistants").

- **Vera follows any thread it's mentioned in**, one that starts with a
  mention and one where someone mentions it in a reply. Every reply there
  reaches it from then on, mentioned or not (`convex/summonThreads.ts`). A reply waits
  2.5 seconds for more, and while anyone's typing in the thread (up to 30
  seconds), so a quick back-and-forth gets one look once it pauses. Then
  a gate (`thread-gate.ts`) asks Jev, a cheap decision model on the AI
  Gateway, which new reply, if any, is meant for Vera: a question to it
  or a follow-up to its answer, not people talking to each other, and
  only clearly so when they're going back and forth quickly. Only that
  one is answered, by the main model, which may still stay quiet. Nothing
  shows Vera typing until the gate says yes. A decision costs about
  $0.00003 and takes about 150 ms; `botThreads` counts each thread's.
- **In the chat itself, only a mention reaches it.** Each message is answered once (`botSummons`), even if the app
  retries the send.
- It reads the 30 messages before theirs, from the thread they wrote in or
  from the conversation (with the original their reply quotes), with each
  message's author named, and can read further back.
- Everyone there reads the answer, so it knows nothing private about
  anyone: no notes, no memory of anyone's chats with Vera, no list of
  anyone's bug reports, and no tools to save or look any of it up. Those
  live only in each person's direct message with Vera. Asked about
  someone's memories, it says it can't share that there.
- It answers only the person whose message it's answering. Other
  people's messages are context, not requests, and every tool acts for
  that person alone and takes no account or conversation, so no one can
  point it at someone else's data.
- It can search the web and take bug reports: searching GitHub, following
  a known issue, or filing one (the privacy notice first, as in a direct
  message, posted in the thread). A report belongs to whoever asked for
  it: updates on it go to their direct message with Vera, never the
  group. Someone else in the thread follows it too by asking to hear when
  it's fixed, and anyone who asks gets its GitHub link, since reports are
  public.
- Asked why it didn't answer something, it says how people reach it (it
  doesn't bring that up otherwise). In a direct message, Vera explains
  how to call it into other conversations when someone asks.
- Each answer counts toward the person's hourly limit, shared with their
  direct messages; the gate's looks don't.
- Like direct messages, only people on this PDS can call it, and it sees
  only messages stored here.

In a direct message's bubbles, the app names no one, since it's just the
two of you. Once Vera has written or is typing there (in a thread), every
sender is named, as in a group, so its messages and the other person's
can't be confused (`map-rows.ts`).

When an issue is closed without a fix, Vera follows the original issue
if it was marked as a duplicate. If the team left a comment when closing
it, Vera's model explains that comment to the reporter in plain words
(`convex/supportClosures.ts`). Otherwise the reporter gets a fixed message.
Whether a report is worth filing at all (not a joke or spam) is the model's
call, with no daily cap.

Vera welcomes every new account (a Better Auth `user.create` hook schedules
`vera:welcome`) and creates itself the first time it's needed.
`npx convex run vera:welcomeEveryone` says hello to accounts made before
Vera existed.

How it works (`convex/bots.ts`, `convex/agent.ts`):

- The PDS router's `afterMutation` sees each message someone on this PDS
  sends. A direct message to an assistant schedules its reply 1.5 seconds
  later; another message pushes it back, so a burst gets one answer.
- One reply runs per conversation at a time. It reads the recent messages
  (the latest 40 to 80, `assistant-history.ts`) and calls the model with
  the assistant's instructions and tools. A reply whose action dies
  without finishing (out of memory, say) is noticed within 15 seconds
  (`agent:watch` asks the scheduler about its job): the next message's
  reply takes over, or with nothing new the person hears that something
  went wrong. Before, the conversation stayed locked for 10 minutes.
  The model answers only through `reply`, one call with all of the
  reply's messages, which can write to that one conversation and nowhere
  else; no tool takes an account or conversation, so nothing can reach
  another person's messages. Text it writes outside a tool is never sent:
  a reply that ends with neither a message nor `stay_quiet` is an error,
  and the model gets one more try, told why (`reply-outcome.ts`). At most
  3 messages per reply, each at most 600 characters (a longer one fails
  the call and the model tries again). One call for the whole reply is what stopped
  replies from losing their first message: with a tool call per message,
  models wrote the first as text outside a tool, took it as said, and
  sent only the rest (Grok 4.7 did in about 1 reply in 20, 2026-11-16).
- A person who writes again before the reply has sent anything
  interrupts it: before each model step after the first and before
  sending, the reply checks for a newer message from them, and if there
  is one it stops (`agentTools.ts` `interruption`), unanswered, so the
  next reply answers everything together instead of two replies
  answering half each. Once it has started sending it finishes, and
  messages that arrive meanwhile get the next reply.
- Models run through the Convex AI Gateway (`@convex-dev/ai-sdk-provider`
  and the AI SDK), billed on the Convex bill, with zero-data-retention
  routing (`assistant-models.ts`). Gemini 4 Hydrogen answers, and GPT-6.2
  Sol, from another provider, takes over when it fails: each model gets
  two tries, or one when the error says retrying won't help (a rejected
  request), before the next. They were picked from 12 models replayed
  through the real reply code on chats and bug reports (2026-11-17):
  both answer in about 5 to 7 seconds from the person's message, never
  lost a reply, and never claimed to have filed or followed a report they
  hadn't. Claude Haiku 5.5 was as fast but did (4 in 30 bug reports), and
  Hydrogen writes the shortest, most natural replies. `ASSISTANT_MODELS`
  (gateway model IDs, comma-separated, in order) overrides them on a
  deployment. Claude Sonnet and Opus 5.5 can't run here: they refuse a
  required tool call, with or without zero retention. Qwen4 Max has no
  zero-retention endpoint.
  The model sees the newest few images in the conversation, in the formats
  it reads. The gateway fetches each by its URL; nothing is sent inside
  the request, which ran replies out of Convex's 64 MB (a 2.4 MB iPhone
  photo did, 2026-10-26). HEIC photos (how iPhones save them) are
  converted once to a JPEG of at most 1568 pixels a side, in a Node
  action (`assistantImagesNode.ts`, about a second), kept in Convex file
  storage, and reused (`assistant-images.ts`). Both models read JPEG,
  PNG, WebP, and GIF; a model that can't read one of the images shown
  goes after one that can, and a format none reads shows as a note. One
  image a model can't read fails the whole request, which is what took
  both assistants down on 2026-10-23.
- The app sends the device's time zone after a message to Vera
  (`timeZones:report`), so it knows the person's date and time.
- Each person gets at most 300 replies an hour from Vera, on a rolling
  basis (a token bucket that refills continuously). Each separate time
  they run it dry is a strike; 5 strikes within a day pause Vera for them
  until the day is up. Over a limit, Vera says so once, without calling
  the model. The rules are plain functions in
  `assistant-limits.ts` (tested); `convex/rateLimits.ts` stores them, with
  `rateLimits:status` and `rateLimits:reset` for operators. (Convex's rate
  limiter Component doesn't fit: it installs a Component of its own, which
  breaks importing `convex.config.ts` outside Convex, as `http.ts` and
  `pds.ts` do.)
- Vera only hears from people on this PDS: a message from another PDS is
  stored there and never reaches this one.
- The app reports its version and device to `supportReporters:reportClient`
  after a message to Vera, for bug reports, and nowhere else.

The AI Gateway needs the Convex team on a paid plan. It works on cloud
dev and production deployments without any key.

### Keeping replies cheap

Every model call sends the whole prompt again: tools, instructions, and
the conversation. The provider's prompt cache bills what it has seen
before for much less (a quarter of the price on Grok 4.7, which Vera
used before), but only while the prompt stays the same at the start and
the conversation only grows at the end. Measured through the gateway
(2026-10-26): appending messages reused everything before them; changing
the end of the instructions reused what came before the change; changing
or dropping any message in the conversation, even the first, reused
nothing. So, when changing an assistant or adding a tool:

- **Instructions and tools change only when something happens.** An
  assistant's `prepare` (agent.ts `Prompt`) returns `instructions` (its
  rules, then what it knows about this person and the world) and `latest`.
  Anything that differs from one reply to the next (the time, memories
  recalled for what they just said, a lookup for this reply) goes in
  `latest`, which comes after the conversation, with the time and the
  team's note. Tool names and descriptions never change.
- **The conversation only grows at the end.** The window of messages the
  model sees moves in jumps (`assistant-history.ts`), and images go by
  URL, with converted ones reused (`assistant-images.ts`). The newest four
  images are shown; a fifth turns the oldest into a note, which costs one
  full-price reply.
- **Check the numbers after a change.** `usage:summary` gives
  `cacheHitRate` and `cachedPartChangeRate`. Filing a report or saving a
  note changes the instructions, so the change rate isn't 0, but it should
  stay low; one near 1 means something in the instructions or tools
  changes every reply.

## Deployments

Both deployments live in the Convex project `vera` (team BSX).

- Production backs TestFlight and store builds. Account domain `vera.chat`.
- `perceptive-magpie-29` is the shared development deployment. Account domain
  `dev.vera.chat`.

```sh
pnpm --filter @vera/backend dev      # push to the development deployment
pnpm --filter @vera/backend deploy   # deploy to production
```

Environment variables on each deployment:

| Name                          | Example                              | Purpose                                       |
| ----------------------------- | ------------------------------------ | --------------------------------------------- |
| `FEDERATION_DOMAIN`           | `vera.chat`                          | Domain in every account address               |
| `SEMANTIC_SEARCH`             | `0` or `1`                           | Enable embeddings for message search          |
| `PASSKEY_RP_ID`               | `vera.chat`                          | WebAuthn relying party ID (permanent)         |
| `PASSKEY_ORIGINS`             | `https://vera.chat`                  | Comma-separated accepted WebAuthn origins     |
| `BETTER_AUTH_SECRET`          | random                               | Better Auth signing secret                    |
| `PASSKEY_APPLE_APP_IDS`       | `39K6A9FP99.chat.vera.app,...`       | Apps listed in the Apple app site association |
| `PASSKEY_ANDROID_PACKAGE`     | `chat.vera.app,chat.vera.app.dev`    | Android apps listed in `assetlinks.json`      |
| `PASSKEY_ANDROID_CERT_SHA256` | `AB:CD:...`                          | Comma-separated Android signing fingerprints  |
| `BUNNY_S3_ENDPOINT`           | `https://ny-s3.storage.bunnycdn.com` | bunny.net Storage S3 endpoint                 |
| `BUNNY_S3_REGION`             | `ny`                                 | Region used to sign uploads                   |
| `BUNNY_STORAGE_ZONE`          | `vera-media`                         | Storage zone (also the S3 access key)         |
| `BUNNY_S3_SECRET`             | secret                               | Storage zone password                         |
| `BUNNY_CDN_URL`               | `https://media.vera.chat`            | Public base URL for media                     |
| `BUNNY_PATH_PREFIX`           | `prod`                               | Folder for this deployment's uploads          |
| `GITHUB_TOKEN`                | secret                               | Files and follows Vera's bug reports          |
| `GITHUB_REPOSITORY`           | `bentsignal/vera`                    | Where Vera files bug reports                  |
| `PARALLEL_API_KEY`            | secret                               | Vera's web search (Parallel)                  |
| `DEV_TOOLS`                   | `true`                               | Dev deployments only: dev sign-in and bots    |
| `DEV_TOOLS_SECRET`            | random                               | Dev deployments only: what dev tools ask for  |

Dev and production never share a secret. The shared dev deployment has its
own storage zone (`vera-media-dev`, served at `vera-media-dev.b-cdn.net`),
files bug reports on the private `bentsignal/vera-dev-reports`, and has
its own web search key. Isolated backends copy these from it
(`scripts/backend.sh`). Its dev tools (`convex/dev*.ts`) work only with
`DEV_TOOLS_SECRET` (`dev-tools.ts`), which `scripts/dev-tools-secret.sh`
fetches for the scripts and Metro; production sets neither `DEV_TOOLS`
variable.

For internal build tests, set `DEV_TOOLS_AUTO_REPLY_TO` on the dev PDS to
a comma-separated list of full local test addresses. These accounts get
scripted replies after a successful send in DMs and groups containing only
listed testers and test bots. Replies follow the account across clients,
including Metro, which skips its duplicate request on the server. Remove
the setting to return to Metro-only replies. Internal builds never need
the dev tools credential. Leave this setting unset in production.

The attachment size limit (50 MB for any file), the
1-minute video cap, and each account's upload allowance (2 GB in any 24
hours) live in `upload-limits.ts`. The app imports the same file to turn
away a file when it's picked, so change them there.

Only this PDS's own accounts can upload (`convex/files.ts`). Each pending
upload reserves 50 MB until checked. The PDS measures a bunny.net upload
after its signed URL expires and again an hour after the first measurement.
Each measurement replaces the previous byte count. An upload over the limit
is deleted and stops uploads for that account for a day. Operators can give
someone their allowance back with
`npx convex run files:reset '{"accountId":"someone@vera.chat"}'`. What a
browser may do with an uploaded file is set at the CDN
(`infra/media-cdn`).

## Passkey domain

Passkeys use the relying party `vera.chat`, and iOS and Android require that
domain to list the app. The production deployment serves
`/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json`
from `convex/appAssociation.ts`. `vera.chat` reaches them through a small
Vercel proxy (`infra/vera-chat-domain`), because Convex custom domains need a
CNAME, which a bare domain cannot have.

## Public discovery

An account domain needs exactly one DNS record. Publish a TXT record at
`_pds.<account-domain>` with this value:

```text
v=pds1;url=https://<deployment>.convex.site/.well-known/decentralized-convex
```

The manifest returns the PDS's current Convex realtime URL, HTTP/auth URL,
public signing keys, and installed protocol versions. The `convex.cloud` and
`convex.site` hostnames are transport details; account identities remain
`username@<account-domain>`. This setup is identical on free and Pro Convex
plans. A host may use Convex custom domains internally, but Vera does not
require or infer `api.` or `pds.` subdomains.

## Message search

Keyword search is always available. Semantic matches are enabled by
default on `vera.chat` and disabled on other domains. To override that
choice for the whole server, run `npx convex env set SEMANTIC_SEARCH 0`
(off) or `npx convex env set SEMANTIC_SEARCH 1` (on) in `services/backend`
for the intended deployment. Use `--prod` for production.

Enabling this sends private message text, including existing history, and
eligible search terms to OpenAI through the Convex AI Gateway with zero
data retention requested. The PDS stores a vector per indexed message.
Turning it off stops new semantic lookups and embedding batches. It leaves
stored vectors in place until the corresponding messages change or are
deleted. This setting is independent of assistant memory.

The minute worker fills old history and embeds pending messages in batches
when enabled. No gateway call is needed for an empty queue. Check the
`messageSearch:build` logs for deferrals and verify that a paraphrase finds
a test message. See [message search](../../.plans/message-search.md) for
the access checks, paging and cost measurements.
