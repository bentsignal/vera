# Bot accounts and the bot API

A bot is a Vera account a program runs. It can send and receive direct
messages and nothing else: it has no passkey, can't sign in to the app, can't
join groups or spaces, and its token works only on the endpoints below.
People see it with a **Bot** label next to its name.

This page is the contract between a Vera PDS and the programs that run bots.
The implementation is in `services/backend`: `convex/botHttp.ts` and
`convex/botApi.ts` (the endpoints), `convex/ownedBots.ts` (making bots,
tokens, access), `convex/botGate.ts` (what the PDS router refuses and
records), and `bot-rules.ts` (the rules, with their tests).
`scripts/bot-api-check.ts` runs the whole contract against an isolated dev
backend.

## Making a bot

A person on a PDS makes a bot in the app: **Settings › Bots › New bot**, with
a username that ends in `bot` (`assistant_bot`, `homebot`) and a display name.
Its address is `<username>@<the person's domain>`, and the person is its
**owner**. The app shows the bot's token once; copy it into the program's
config. From the same screen the owner can make a new token (the old one
stops working at once), revoke the token (the bot goes quiet until it gets a
new one), and choose who can message the bot. Each person can own up to 5
bots.

On a development PDS, an operator can do the same from `services/backend`:

```sh
npx convex run ownedBots:createFor '{"owner":"ios@<domain>","username":"assistant_bot","displayName":"Assistant"}'
npx convex run ownedBots:allowFor '{"bot":"assistant_bot@<domain>","accountId":"someone@<domain>","allowed":true}'
npx convex run ownedBots:newTokenFor '{"bot":"assistant_bot@<domain>"}'
npx convex run ownedBots:revokeTokenFor '{"bot":"assistant_bot@<domain>"}'
npx convex run ownedBots:list
```

`createFor` and `newTokenFor` print the token. On production these act for
someone else, so only with their say-so.

## Who can message whom

- **The owner** can always message the bot, and the bot can always message
  its owner.
- **Allowed accounts**, which the owner adds, are the same as the owner.
- **Anyone else** on the bot's PDS can message it only when the owner chooses
  "Anyone" (the default is "Only people I allow"). The bot can answer them in
  the conversation they started, but can't start one with them.
- People on other PDSs can't message bots yet, and bots can't be added to
  groups or spaces: the PDS refuses both (`BOT_NOT_ALLOWED`,
  `BOT_DIRECT_ONLY`).

A message someone isn't allowed to send is refused when they send it, so it
never reaches the bot. If the owner later narrows access, the bot can no
longer write in conversations with people who lost it.

## The API

Base URL: the PDS's HTTP address plus `/bots/v1`. For a Convex-hosted PDS
that's `https://<deployment>.convex.site/bots/v1` (the `httpUrl` in the
PDS's discovery manifest). Every request carries the token:

```http
Authorization: Bearer vbot_...
```

Requests and responses are JSON (`Content-Type: application/json`). Times are
milliseconds since the Unix epoch.

### `GET /bots/v1/me`

Who the bot is, and where its updates are now.

```json
{
  "address": "assistant_bot@vera.chat",
  "displayName": "Assistant",
  "owner": "shawn@vera.chat",
  "access": "allowed",
  "allowed": ["shawn@vera.chat"],
  "cursor": 41
}
```

`allowed` always includes the owner. A new program that shouldn't answer old
messages starts its updates from `cursor`.

### `GET /bots/v1/updates?after=<cursor>&wait=<seconds>`

New messages to the bot, oldest first: a long poll. It answers at once when
there are updates after `after`, and otherwise waits up to `wait` seconds
(0 to 25, default 25) for one, then answers with none.

```json
{
  "updates": [
    {
      "id": 42,
      "type": "message",
      "message": {
        "conversationId": "direct:assistant_bot@vera.chat:shawn@vera.chat",
        "messageId": "4f0c…",
        "from": "shawn@vera.chat",
        "body": "Is the build done?",
        "sentAt": 1797000000000,
        "threadId": null,
        "attachments": [
          { "kind": "image", "url": "https://…", "name": null }
        ]
      }
    }
  ],
  "cursor": 42
}
```

- Pass the response's `cursor` as the next `after`. Updates are numbered per
  bot and only go up, so a client that keeps its cursor sees each one once;
  `after` omitted means 0, every update still kept.
- Updates are kept 7 days, then dropped.
- At most 100 per response; more come on the next call, at once.
- `threadId` is the thread's original message when the person wrote inside a
  thread; reply there by sending with the same `threadId`.
- Only new messages are delivered: not edits, deletions, reactions or
  typing.
- Give the HTTP client a timeout longer than `wait` (say `wait` + 10 s).

### `POST /bots/v1/messages`

Sends a message.

```json
{
  "to": "shawn@vera.chat",
  "body": "The build finished: 3 tests failed.",
  "messageId": "9a3e5b2c-…"
}
```

- `to` (an address) sends in the bot's direct conversation with that
  account, opening it if needed. Or give `conversationId` from an update.
- `threadId` (optional) replies inside that thread.
- `messageId` (optional, a UUID the program makes) makes retries safe: a
  second send with the same ID returns the first message instead of sending
  again.
- `body` is plain text, 1 to 4,000 characters.

Response:

```json
{
  "conversationId": "direct:assistant_bot@vera.chat:shawn@vera.chat",
  "messageId": "9a3e5b2c-…",
  "sentAt": 1797000000000
}
```

The person gets the same notification as for any other message.

### `POST /bots/v1/typing`

```json
{ "conversationId": "direct:…", "typing": true }
```

Shows the bot typing in that conversation, or stops. It lasts a few seconds
unless repeated; sending a message stops it. Responds `{}`.

### Errors

A failed request answers with an HTTP error status and:

```json
{ "error": { "code": "RATE_LIMITED", "message": "…", "retryAfterMs": 1200 } }
```

| Status | `code`                                   | Meaning                                                                 |
| ------ | ---------------------------------------- | ----------------------------------------------------------------------- |
| 400    | `INVALID_REQUEST`                        | Missing or malformed fields, or a body that's empty or too long         |
| 401    | `TOKEN_INVALID`                          | No token, or one that was revoked or replaced                           |
| 403    | `NOT_ALLOWED`                            | The bot may not write to that account or conversation                   |
| 404    | `CONVERSATION_NOT_FOUND`, `NOT_FOUND`    | No such conversation for this bot, or no such endpoint                  |
| 429    | `RATE_LIMITED`                           | Too many sends: wait `retryAfterMs`                                     |
| 5xx    | `INTERNAL`                               | Retry with backoff                                                      |

Sends share the allowance people have: 30 at once, refilling 30 a minute.

## Notes for bot programs

- Trust `from` and `conversationId`: the PDS sets them, and a person can only
  reach the bot if the owner's access rules let them.
- Keep the cursor on disk so a restart neither repeats nor skips messages.
- On a network error or 5xx, back off (1 s, doubling to a minute) and poll
  again with the same `after`.
- Keep the token out of source control: it is the bot's whole identity.
