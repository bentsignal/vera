# Message search

Issue #170. People can search the text of any message they can read, from
the Search tab (every conversation) and from a conversation's info screen
(that conversation only).

## What ships now: each account's home PDS

`messages.searchMessages({ text, conversationId? })` runs on the
searcher's home PDS only (no `routes`, so the client asks no other PDS).

- A Convex search index on `messages.body`, filtered by `conversationId`
  (`search_body`). Edits change the indexed text; deleted messages are
  gone, or kept without text as a thread's original.
- Without `conversationId` it searches the `MAX_SEARCHED_CONVERSATIONS`
  (200) conversations the caller can read with the newest activity, one
  index search each (`CANDIDATES_EACH` best matches), channels left out of
  the inbox included. With it, that conversation only.
- Access is the same as reading: conversations you're a member of now, and
  the channels of spaces you belong to now. Someone who left a group or was
  removed from a space can't read it, so it isn't searched. (People added
  to a group see its earlier messages, so search finds them too.)
- Convex matches any word; the handler keeps messages where every searched
  word starts one of the message's words, ignoring case
  (`searchWords.ts`). Results are the newest `MAX_SEARCH_RESULTS` (50).
- Replies kept in their thread are found and open the thread at the reply;
  others open the conversation at the message.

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
history is only searchable once the phone has fetched it. This design
doesn't block that; the app's search screens would read a local index
instead of `searchMessages`.
