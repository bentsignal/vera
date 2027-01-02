# Message search

Issue #170. Search looks through each visible account's home PDS, or just
the conversation chosen on its info screen. A result opens the message,
including a reply in its thread. A home PDS only finds messages it stores.
Messages written on a different PDS still need the federation work below.

## One list per search

After a 400 ms typing pause the phone starts keyword and semantic lookups
together. It holds the previous list, including people and chats, until it
has the new results and names. It shows keyword matches newest first,
then related messages in similarity order within each account. Older
pages append. Live edits update the text and deleted or inaccessible
results disappear. Results from a different account scope never carry over.

The related-message action has a 1.6 second client deadline. A failure,
timeout or disabled server means keyword results alone for this search.
A late answer cannot reorder what's on screen. Numbers and standalone
alphanumeric codes use just keyword search.

## Keywords, scope and paging

`searchText` stores one row per message containing words. It holds the
normalized text and a reference to the original. Sends and history imports
write it in the same transaction. Edits replace it with a new ID and remove
any old vector. Deletion removes both. Deleting a channel schedules a
batched sweep. The host's minute worker also backfills old messages in
resumable batches of 100, even if the server is quiet. Existing history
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

## Related messages

The PDS's `messageSearch` module owns gateway calls. It uses the same
zero-data-retention setting as assistant memory, with OpenAI
text-embedding-3-small at 256 dimensions. This processes ordinary private
messages, including history, and search terms on enabled servers. See
[server settings](../services/backend/README.md#message-search).
Do not fall back to a provider without ZDR.

One shared cron runs each minute. A missing vector on a text row is the
queue. The worker embeds batches of up to 48 messages, each separately,
so a quiet chat needn't fill a block. It sends up to 2,000 Unicode code
points per message. Keyword search keeps the whole text. Late writes
check the exact text row ID and skip superseded versions. Failed batches
stay pending. Sending a message schedules no embedding job.

A signed-in local account has its own search allowance. The component runs
Convex vector search with conversation filters in groups of 64. It keeps
the best 24 candidates per account with score at least 0.40 and stops
starting new groups after 1.2 seconds. Semantic recall is approximate and
a large inbox can time out. The action checks membership before returning
opaque IDs. A live PDS query checks those versions, scope and membership
again, removes keyword duplicates, and fetches the original messages.

## Costs and limits

- The initial prefix implementation wrote a document for every prefix of
  every distinct word. With `devFullSeed.ts` bodies 0–119, 32-character IDs
  and a group conversation ID, Convex `getDocumentSize` averaged 42.9 rows
  and 8,617 bytes per message. This version averaged 311 bytes for keywords
  alone and 2,672 bytes including the vector and its reference. Eight
  emoji-only bodies produced no rows. These are document sizes, excluding
  database indexes, the vector index, reads, gateway and execution costs.
- The tradeoff is read bandwidth. A rare or absent word can scan the
  searcher's entire text history. Common searches can stop at the first
  page. The phone fetches additional pages automatically as needed. A
  Convex full-text index has a [1,024 result limit](https://docs.convex.dev/production/state/limits)
  and its relevance ordering doesn't provide this chronological cursor.
- In an isolated gateway check with 16 synthetic query/message pairs,
  256 and 512 dimensions each ranked the intended message first in all
  16 cases. At 128 dimensions it was 15. This checks ranking before the
  similarity cutoff, not recall on real histories. Monitor read bandwidth,
  vector query usage, queue progress and gateway spend as history grows.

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
