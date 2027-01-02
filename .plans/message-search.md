# Message search

Issue #170. Search looks through each visible account's home PDS, or just
the conversation chosen on its info screen. A result opens the message,
including a reply in its thread. A home PDS only finds messages it stores.
Messages written on a different PDS still need the federation work below.

## One list per search

After a 400 ms typing pause the phone asks for keyword matches. It holds
the previous list, including people and chats, until it has the new results
and names. It shows messages newest first. Older pages append. Live edits
update the text and deleted or inaccessible results disappear. Results
from a different account scope never carry over. If a lookup takes a second
after the debounce, a spinner fades in over the list. It stays for at least
500 ms without moving rows, blocking taps or delaying results.

## Explicit filters

Search keeps ordinary names in the text. The filter row and typed operators
produce the same parameters. For example, `from:Maya driving is:dm` looks
for Maya's own messages in direct chats. `in:"Maya Chen" driving` searches
both sides of that conversation. Ambiguous names offer a choice. The phone
resolves suggestions from loaded inbox and space pages. It can page older
inbox entries, and a full address works even without a suggested profile.

- `from:` and `mentions:` use account IDs. `me` resolves separately for
  each account. Mentions are explicit @mentions.
- `in:` scopes the search to one account and conversation. `is:` selects
  DM, group or channel. The conversation screen already fixes these.
- `has:` accepts image, video, file and link. Multiple choices require all
  of them. Links use the same recognition as message previews.
- Date offers On, Before, After, Between dates and Between years. Typed
  forms include `date:2025-04-02`, `date:2023..2025` and
  `date:2024-02-29..2024-04-30`. Both endpoints count. The phone sends
  local calendar boundaries as an inclusive start and exclusive end in
  milliseconds, so daylight saving changes work. Before and After exclude
  the specified day.

Filters work without keywords. The server applies them while paging and
uses the existing time index to seek directly into the interval. Future
natural-language retrieval can call the same structured operation.

## Keywords, scope and paging

`searchText` stores one row per live message, including captionless media.
It holds normalized text, author ID, optional content types and mentioned
account IDs, and a reference to the original. Sends and history imports
write it in the same transaction. Edits replace the row. Deletion removes it.
Deleting a channel schedules a batched sweep. The host checks every ten
minutes for unfinished indexing, even on a quiet server.
Each batch indexes up to 100 older messages, saves the cursor
and immediately schedules the next batch until complete. Existing history
becomes searchable as that backfill and the inbox fill progress.

- Every query word must start a word in the body, ignoring case. A query of
  only single letters matches whole words. A missing keyword cannot be
  inferred from an attachment or a link preview.
- The component reads the caller's inbox entries including hidden channels,
  128 at a time. `moreScopes` continues with `afterConversation`. Inside one
  chat it checks membership first. It checks current access again before
  returning any body, including when an inbox entry is stale.
- Each conversation's rows are ordered by timestamp and ID. A heap merges
  them newest first. Each call stops after 50 matches, 8,000 examined rows
  or around 8 MB of reads. `next` resumes after the last row examined,
  including when a page has no matches. The phone merges accounts and groups
  of conversations and advances the newest outstanding boundary first.
  Neither inbox size nor the number of keyword matches has a fixed cutoff.

## Why keyword-only

In a test with ten queries over the same authenticated connection in
Maya’s seeded conversation, the median keyword response took 253 ms.
With semantic results included, the median was 921 ms,
excluding debounce and rendering. “kibble” found the one message with that
word. All nine extra results were unrelated, including seven “lol” replies.
Shawn chose keyword-only for this release. Message search sends no text to
an embedding provider and stores no vectors. The assistant's separate
memory feature is unchanged.

## Costs and limits

- The initial prefix implementation wrote a document for every prefix of
  every distinct word. With `devFullSeed.ts` bodies 0–119, 32-character IDs
  and a group conversation ID, Convex `getDocumentSize` averaged 42.9 rows
  and 8,617 bytes per message. The text-only prototype averaged 311 bytes and skipped
  eight emoji-only bodies. Filters now include those bodies and add
  sender and optional filter data to each row. These are document sizes, excluding
  database indexes, reads and execution costs.
- The tradeoff is read bandwidth. A rare or absent word can scan the
  searcher's entire text history. Common searches can stop at the first
  page. The phone fetches additional pages automatically as needed. A
  Convex full-text index has a [1,024 result limit](https://docs.convex.dev/production/state/limits)
  and its relevance ordering doesn't provide this chronological cursor.

## Later: other servers

Decided with Shawn (2026-12-18): build contacts first, then cross-server
search as its own change.

- Fan out per server, not per conversation: home knows every conversation
  and its members, so the app sends one request to each distinct other
  PDS with the conversation IDs it shares there.
- That PDS has to check the searcher may read each conversation, which
  needs the membership copies in `.plans/messaging-v1.md` ("Later: other
  servers"), and should take searches only from accounts that share a
  conversation with (or are contacts of) one of its accounts, behind a
  per-account rate limit.
- Its answers need a per-conversation `trust` check (today `routes` are one
  set of addresses per query), so a server can only add its own accounts'
  messages, in conversations it was asked about.

## Later: end-to-end encryption

With end-to-end encryption (#358, #401) the server can't read message text,
so server-side search stops working for encrypted conversations. Search
then moves to the device: an index over the messages the phone has
decrypted and kept, the way Signal, WhatsApp, and iMessage do it. Old
history is only searchable once the phone has fetched it. The app's search
screens would read a local index instead of `searchMessages`.
