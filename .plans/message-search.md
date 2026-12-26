# Message search

Issue #170. People can search the text of any message they can read, from
the Search tab (every conversation) and from a conversation's info screen
(that conversation only).

## What ships now: each account's home PDS

`messages.searchMessages({ text, conversationId?, cursor? })` runs on the
searcher's home PDS only (no `routes`, so the client asks no other PDS).

Requirements from Shawn (2026-12-26): search every message you can read,
with no cap on how far back or how many results; cheap; fast.

### Why not Convex's search index

The first version used a Convex search index on `messages.body`. Convex
bills each search for the full size of the index it runs against,
regardless of filters or results, and a search can scan at most 1,024
results, ranked by relevance across the whole server. Narrowing it to the
conversations someone can read doesn't lower the cost, and on a shared
server other people's messages could push yours past the 1,024 cap. Its
only filter is equality, so "any conversation I'm in" meant one search per
conversation, each billed in full.

### The word index (`messageWords`)

A row per start of each word a message says (two letters up to 20, plus
one-letter words), with the conversation and time:
`by_conversation_word_sent` = `[conversationId, word, sentAt]`
(`messageWords.ts`, `searchWords.ts`).

- Written with the message (`storeMessage`, history imports), rewritten
  on edit, removed on delete; a deleted channel's rows are swept in
  batches, a deleted conversation's with the rest of it.
- Messages from before the index are filled in once by a backfill that
  the first message numbered after deploying starts (`sequencing` key
  `messageWords`), 100 messages a run. Until it finishes, older messages
  are found only as far as it has reached.
- Storage is ordinary database rows, about 20–40 small rows per message.
  That costs more storage than the message itself, but database storage
  is $0.20/GB a month, and each row is written once.

### How a search reads it

1. The conversations to search: the one asked for (after `requireAccess`),
   or every inbox row of the caller (hidden channels too). Before inbox
   rows are filled, the old every-membership read.
2. The lookup word is the search's longest word (the fewest messages have
   it), cut to 20 letters. Each conversation's rows for it are already in
   time order, so they're merged newest first (`searchMerge.ts`): read
   the first two rows of every conversation, then more from whichever
   conversation's rows come up, doubling each time.
3. Each row's message is read and kept if it still exists, isn't deleted,
   says every word (`saysAll`), and the caller can read its conversation
   (`findAccess`, once per conversation with a match).
4. A page stops at about `SEARCH_PAGE_SIZE` (50) messages, or after
   checking 2,000 rows, and returns `next`: where it stopped (a time and
   the messages read at it). The next page continues from there, so every
   message is reachable. The app asks for the next page as you scroll,
   and on its own while it has fewer than a page.

A search reads only rows in conversations the caller can read, so other
people's messages never cost anything or crowd results out. A word few
messages say costs one small read per conversation; a common word reads
little more than the messages shown.

The one bound left is Convex's: a query can read at most 4,096 index
ranges, so someone in more than about 4,000 conversations would need the
conversations split across calls too.

### Matching and order

Every searched word must start one of the message's words, ignoring case
("piz" finds "pizza", "izza" doesn't). A search of only one-letter words
matches them as whole words. Results are newest first. Replies kept in
their thread are found and open the thread at the reply; others open the
conversation at the message.

Access is the same as reading: conversations you're a member of now, and
the channels of spaces you belong to now. Someone who left a group or was
removed from a space can't read it, so it isn't searched.

**The gap:** each PDS stores its own accounts' messages, so in a
conversation with people on other servers, the home PDS finds only what
its own accounts wrote. Everyone on vera.chat talking to each other is
unaffected.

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
