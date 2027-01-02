# `@decentralized-convex/messages`

First-party authenticated Messages protocol and Convex Component.

The protocol explicitly requires `accounts@1`, so a host cannot install
Messages without a compatible Accounts plugin. Messages receives canonical
identity from the root PDS router and keeps its hot read/write path inside one
Component boundary.

It covers direct conversations, groups, and spaces with text channels, plus
attachments (as public URLs), Open Graph link previews, emoji reactions,
read state, muting, and Expo push notifications. Every read and write checks membership; channel
membership comes from the space. Design notes live in
[`.plans/messaging-v1.md`](../../.plans/messaging-v1.md).

`messages.list` returns one page of messages, newest first, while carrying the
conversation's member addresses as transport metadata. The core client reads
that metadata from home and discovers the current participant PDS deployments.

```ts
import messages from "@decentralized-convex/messages/convex.config";
```

Two Component functions are for the host alone, never clients:
`history.importHistory` inserts already-written messages at their original
times (imports and seed data), and `history.deleteConversation` deletes a
conversation and everything stored with it, a batch per call until it
returns `{ done: true }`.

Link previews: a sent message gets a card for each of its first four
different links (`linkPreviews`, in order). Each card's `preview` is absent
while the author's PDS fetches it and null when it has none, so an app can
draw a placeholder from the start and cut the links out of the text
(`withoutUrls`). Apps call `messages.prefetchLinkPreviews` once typing
pauses and read the results with `messages.linkPreviews`. The PDS keeps
fetched previews in a cache for six hours (ten minutes for a link with
none), so a prefetched link's card is in the message when it's stored.
`linkPreview` still carries the first link's preview for older apps. The
server only fetches public http(s) hosts on the standard ports, with a 5
second timeout per try and at most 512 KB of each page's head. It checks
every redirect before following it, and looks each name up first (DNS over
HTTPS, since Convex's runtime has no DNS lookup of its own) to refuse one
that points at a private address; see `fetchPublic` in
`@decentralized-convex/address` for what that can't catch. Previews are
fetched for the PDS's own accounts only: a visitor (`identity.home`) gets
link-only cards for links not already cached, since their own server
fetches their previews. Each account can start 20 prefetches at once,
refilling one every 3 seconds (`prefetchLimits.ts`); cached links cost
nothing. Sites let different link
expanders through, so a page that comes back blocked or without Open
Graph tags is tried again as the next of `PAGE_AGENTS` (iMessage's, then
WhatsApp's, Slack's, Discord's, and a browser's; see `agents.ts`), for
up to 12 seconds in all. Apps load preview images as
`PREVIEW_IMAGE_USER_AGENT`, since some image CDNs block other crawlers
and Reddit only draws its real post image for link expanders. A tweet
(an x.com or twitter.com status link) is read from its page's tags like any
other, then tidied (`sites.ts`): no like counts in its title, no profile
picture as its image, and its t.co links spelled out. A tweet's video isn't
in those tags, so its card is a picture that opens the tweet. (The API X's
embeds use had the video, but since December 2026 it refuses everyone
else.) `video` stays in `linkPreview` for the messages that have one.

`messages.searchMessages` finds messages that say every word of `text`
(each word starting one of the message's, ignoring case), newest first, in
every conversation the caller can read now, or with `conversationId`, in
that one. Optional `filters` combine `authorId`, `mentionId`, `kind`
(`direct`, `group`, `channel`), `has` (all specified types among `image`,
`video`, `file`, `link`), `since` (inclusive) and `until` (exclusive) in
epoch milliseconds. Use empty `text` to search by filters alone, including
messages with no caption. Page through older text with `cursor` from `next` and through
groups of conversations with `afterConversation` from `moreScopes`. The
host periodically calls `searchIndex.fill` to start or resume indexing
existing history. Only the home PDS answers,
so messages other servers store aren't found yet (see
[`.plans/message-search.md`](../../.plans/message-search.md)).

`messages.inbox` lists direct messages and groups. With `{ channels: true }`
it also lists the channels of your spaces, each with its `spaceName`, so an
app can show every conversation in one inbox. Per-account settings live on
the member row: `messages.setPinned` pins any conversation (`pinnedAt`), and
`messages.setShowInInbox` leaves a channel out of that inbox while it stays
in its space (`showInInbox`, on by default). Channels get a member row the
first time one of these, or a read, is stored. Each conversation also says
how far the caller has read it (`readAt`, which `messages.markRead`
moves): only ever the caller's own place, so an app can mark where new
messages start without anyone else learning what was read.

`messages.createGroup` takes an optional `name`; apps title a group without
one with its other members' names (`listNames`, in address order), and its
pushes do the same for each recipient. Anyone in a group can add people
with `messages.addGroupMembers` (up to 50 in all); they join straight away
and see its earlier messages. `messages.memberEvents` lists who joined a
group (and who added them) and who left, oldest first, so apps can show
it between messages; other conversations have none. `createGroup`, `createSpace` (for the
space and its #general), and `createChannel` accept IDs the app made with
`createdId(kind, creator, uuid)`, so an app can show and open the new thing
before the PDS answers. The PDS checks that such an ID names the creator's
home domain; a retry with the same ID returns what exists, and any other
reuse fails with `ID_TAKEN`. Direct conversation IDs are
`directConversationId(a, b)`, so apps can open one right away too.

People join spaces by accepting an invitation or opening an invite link.
`messages.inviteToSpace` (`invite`) leaves a pending invitation that
`messages.spaceInvites` lists for the invitee until they call
`messages.acceptSpaceInvite` or `messages.declineSpaceInvite`; a space lists
its pending invitees in `invited`. `messages.createSpaceInviteLink` (`invite`) returns a random code that lasts `expiresIn` milliseconds (at most a
year), or forever without it. `messages.spaceInviteLinkPreview` shows any
signed-in account where a code leads, and `messages.joinSpaceWithLink` joins
through it. `messages.spaceInviteLinks` lists a space's live links (all of them
with `manageInvites`, otherwise your own). Its maker, or anyone with
`manageInvites`, can change how long one lasts with `messages.setSpaceInviteLinkExpiry` (measured from when it was
made) or delete it with `messages.revokeSpaceInviteLink`. `messages.addSpaceMembers`, which adds people
without asking, remains for apps from before invitations. When someone is removed
(`messages.removeSpaceMember`), every link made before then stops working
for that account: its preview is `null` and joining fails with
`SPACE_INVITE_LINK_NOT_FOUND`. Links made afterwards work, and someone who
left on their own can rejoin with any live link.

Space roles and permissions: only the space's host (the PDS that stores
it) decides who may change a space, on every write. The owner may do
everything. Everyone else may do what Everyone may
(`everyonePermissions` on the space, by default `invite` and `addEmoji`)
plus what each of their roles grants. The permissions are listed in
`SPACE_PERMISSIONS`: `editSpace`, `manageChannels`, `invite`,
`manageInvites`, `addEmoji`, `manageEmoji`, `removeMembers` and
`manageRoles`. A space's roles (`messages.spaceRoles`) are in rank order;
a role with `admin` grants every permission, including any added later. A
new space starts with an Admin role nobody has. `messages.createSpaceRole`,
`updateSpaceRole`, `deleteSpaceRole`, `setSpaceMemberRole` and
`setEveryonePermissions` need `manageRoles`, reach only roles ranked below
the caller's highest, and grant only what the caller may.
`removeSpaceMember` reaches only people ranked below the caller. `space`
reports what the caller may (`permissions`), their roles (`roleIds`), and
what Everyone may; members carry their `roleIds`. `role` stays `owner` or
`member` for older apps, and permissions are plain strings so a newer PDS
can add one without older apps failing to read a space. A PDS that
predates permissions reports none: apps then let the owner do everything
and everyone else `invite` and `addEmoji`. Refusals fail with
`SPACE_PERMISSION_REQUIRED`, `SPACE_ROLE_RANKS_ABOVE`, or
`SPACE_MEMBER_RANKS_ABOVE`.

Pinned channels: a space's page shows two lists, kept apart so neither
changes the other. `everyonePins` are the ones the space pins
(`messages.pinChannelForEveryone`, with `manageChannels`), at most
`MAX_SPACE_PINS`; past it, `TOO_MANY_PINNED`. `pinnedChannels` are the
ones the caller pinned for themselves (`messages.pinChannel`, stored on
their member row), as many as they like. A channel can be in both.
`messages.orderPinsForEveryone` and `messages.orderPins` set their order.

`messages.moveChannel` (`manageChannels`) moves a channel in its space's
list by giving it a `position` between its new neighbors', so positions
aren't always whole numbers.

Mentions: `messages.send` takes `mentions`, each an `accountId` and the
`name` written after its `@` in the body (the display name at the time).
The PDS keeps only mentions of other members of the group or channel whose
`@name` is in the body, stores them on the message (`mentions`), and notes
each mentioned account in its `mentions` table so their activity finds
it. Direct messages have none, apart from assistants'. Apps bold `@name`
wherever it appears.

Assistants: accounts the host answers people with (Vera's assistant, say)
can be @mentioned in any conversation, direct messages included, without
being members, and those mentions are kept. The host makes an account one
with the Component mutation `assistants.setAssistant`, watches sends for
mentions of it (the router's `afterMutation`), and answers through the
Component's host-only functions: `assistants.summonContext` reads what
the caller can see before their message (the thread it's in, or the
conversation, with the original it replies to), `assistants.reply`
posts the answer in that message's thread, `assistants.setTyping` shows
it typing there, and `assistants.threadTyping` lists who else is typing
there. Each checks that the message is the caller's own, in a
conversation they're in. An assistant's reply doesn't join its thread:
which later replies there it reads is the host's choice. Clients can't
call any of these.

Alerts: each group, channel, and space alerts an account about `all`
messages, only ones that `mentions` them, or `none` (no activity and no
pushes). `messages.setAlerts` chooses for a conversation and
`messages.setSpaceAlerts` for every channel of a space; a channel's choice
wins over its space's, and a space's or group's over the account's
defaults (`groupAlerts` and `channelAlerts` in the notification settings).
Choosing what it would get anyway follows those again. Conversations,
channels, and spaces report the level as `alerts`; `muted` (and
`setMuted`/`setSpaceMuted`) remain for older apps and mean `none`. Direct
messages are `all` or `none`.

Editing and deleting: `messages.editMessage` changes the text of the
caller's own message, and who it mentions (as `send` takes them); its
attachments stay, and it comes back with `editedAt`, unless the edit came
within 10 seconds of sending it (a quick typo fix). Its link cards are
redone when its links change, and anyone it newly mentions finds it in
their activity, without a push. `messages.deleteMessage` deletes the
caller's own message for everyone, with the reactions and mentions stored
with it. A thread's original that has replies stays as a placeholder
(`deletedAt`, with no text, attachments, link previews, or mentions), so
its thread can still be opened, and goes once its last reply is deleted;
any other deleted message is gone. Deleting a reply takes it out of its
thread's count. Either operation fails with `NOT_MESSAGE_AUTHOR` on anyone
else's message. Replies stored on the author's PDS that quote the message
follow it: their quote takes the new text, or is marked `deleted` with
its text and attachment removed. Quotes name the message they're of
(`quote.messageId`); ones from before that are matched by author and
text. Replies stored on other PDSs keep their quote until federation
carries changes there. Inbox previews, unread counts, and activity skip
deleted placeholders.

Reactions follow the same author-home rule as messages: `messages.react`
stores your reaction on your home PDS, and `messages.reactions` (given the
message IDs on screen) gathers reactions from every member's PDS.

Your quick reactions, the emoji offered first when reacting, live on your
home PDS too, so every device shows the same ones in your order:
`messages.setQuickReactions` replaces them (at most `MAX_QUICK_REACTIONS`,
each a valid reaction, no repeats), and `messages.quickReactions` returns
`{ reactions }`, or null until you change them, when apps show their own
defaults. Each entry is an object (`{ emoji }`) so it can carry more
later, such as a custom emoji.

Custom emoji: each account has a set of its own and each space one of
its own (`messages.customEmoji`, with `spaceId` for a space's, members
only). `messages.addCustomEmoji` and `messages.removeCustomEmoji` change
the caller's set, or a space's (`addEmoji` to add, `manageEmoji` to
remove). Each has a `name`
(`CUSTOM_EMOJI_NAME`), an `id` the app makes with `customEmojiId` (whose
set, then a UUID), and the public address of its image, which the host
stores like any upload. A reaction with one has `emoji` set to its
`:name:` and `custom` naming its ID and image, so it draws without asking
the set, and apps that don't know custom emoji show `:name:`. The PDS
checks that shape, not whose emoji it is: apps offer an account's own
anywhere and a space's in its channels. A removed emoji leaves its set;
reactions made with it keep showing it. Quick reactions take custom emoji
too, distinct by ID.

An account's own set lives on its home PDS: a visitor adds only to a
space's set (`HOME_ACCOUNT_REQUIRED`). The host decides where an added
emoji's image may be, since it knows where its uploads go: Vera's PDS
router takes only its own media addresses (`emojiImageUnder`). Apps check
custom emoji from other PDSs again before drawing them (`validCustomRef`,
`validReactionEmoji`, and the queries' `trust`): one that isn't well
formed shows as its `:name:`.

Typing follows the same rule: `messages.setTyping` stores that you're
typing in a conversation (or with `threadId`, a reply in that thread) on
your home PDS, and `messages.typing` gathers who else is from every
member's PDS. Apps call it as the text changes, at most every
`TYPING_REFRESH`, and someone stops showing `TYPING_TIMEOUT` after the
last time, or at once with `typing: false`. `send` ends its author's
typing in the same write that stores the message, so a reader gets the
message and the stop together. Each typist comes with `expiresIn`, how
long they have left as the PDS answered, which apps count down from when
the answer arrived, so no device's clock has to agree with a PDS's; and
with `typedAt`, on the same clock as the `sentAt` of that PDS's messages.

Activity: `messages.activity` lists what happened while the caller was
away, newest first: messages others sent (one item per conversation, with
the newest, a count, and the authors) and others' reactions to the caller's
messages (one item per message). Muted conversations and channels left out
of the inbox don't appear. With `{ mentions: true }`, each message that
@mentions the caller is a `mention` item of its own (from any conversation
not at `none`), and a conversation at `mentions` shows nothing else;
without it, a conversation at `mentions` lists just the messages that
mention the caller. With `{ aboutYou: true }`, activity is only what's
about the caller: no conversation items (the inbox has those), and each
reply to the caller's message sent in a group or channel is a `reply`
item of its own (from any conversation not at `none`, unless the caller
turned the thread's bell off, or it also mentions them). Apps report items
that came into view with
`messages.markActivitySeen` (each item's `key`, through its newest activity
`at`); an item stays for a day after it's seen (`ACTIVITY_SEEN_LIFETIME`),
then goes until something newer happens in it. `markRead` sees a
conversation's activity too (its messages, mentions, and replies to the
caller up to `readAt`, and its reactions so far). Unmuting a conversation or space starts clean: activity from while
it was muted never shows. Nothing older than a week
(`ACTIVITY_HORIZON`) shows, seen or not. Reactions name the message's
author (`messageAuthorId`) when the message is stored on the reactor's
PDS, which is how its author's activity finds them; reactions from before
that field don't appear. Like the inbox, only this PDS's messages and
reactions are listed.

## Push notifications

Each new message sends one Expo push per recipient device: to each other
member whose alerts let it through (everything, or a message that
mentions them), who has pushes on (and, for a direct message, direct
message pushes). The push is shaped for iOS
communication notifications:

| Field            | Value                                                                                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`          | Sender's display name                                                                                                                        |
| `subtitle`       | Group name (an unnamed group's other members), or `Space #channel`; omitted for direct messages                                              |
| `body`           | Message preview (or "Sent a photo" and similar)                                                                                              |
| `mutableContent` | `true`, so the app's Notification Service Extension can run                                                                                  |
| `threadId`       | Conversation ID                                                                                                                              |
| `data`           | `accountId`, `conversationId`, `conversationName` (null for DMs), `kind`, `messageId`, `senderAvatarUrl` (or null), `senderId`, `senderName` |
| `badge`          | The recipient's app icon badge (see below); left out if it can't be counted                                                                  |

The sender's name and photo come from their Accounts profile. Messages are
stored on the author's home PDS, so that profile lives on the same
deployment, but a Convex Component cannot read a sibling Component's tables.
The notification action instead calls `accounts.getProfile` through the
PDS's own public root router (`pds:dispatchQuery` at `CONVEX_CLOUD_URL`), the
same unauthenticated request any client makes. If that fails, the push uses
the name stored on the message and no photo.

Someone whose app has the conversation (or, for a reply kept in its thread,
that thread) on screen doesn't get the push at once. Their app shows the
message before the push could arrive, and if they put the app away a
moment later the push would pop up for a message they'd just read. Apps
say what's on screen with `messages.setReading` (when it opens, when the
app comes back to it, and every `READING_REFRESH`; it lapses after
`READING_TIMEOUT`), and mark read only what shows with the app in front,
at once when it's put away. Their push waits 4 seconds and is sent only if
they haven't marked the message read by then. Apps that don't call
`setReading` get their pushes at once, as before, since they may mark
read in the background.

A new reaction sends the message's author a push too, 3 seconds later (if
it's still there): the reactor as the title and sender, "Reacted ❤️ to
“…”" as the body, and `data` like a message's with `kind: "reaction"` and
the `emoji`. It's skipped for reactions to your own messages.

Each account chooses which pushes it gets with
`messages.setNotificationSettings` (read with `messages.notificationSettings`):
`enabled` off silences all of them, and `directMessages`, `reactions`, and
`invites` turn off one kind each. Groups and channels follow their alerts
(above); `groups` and `channels` are whether those defaults aren't `none`.
A conversation's own alerts still apply on top.

Inviting people to a space sends each invitee a push too: the space's name
as the title, "<inviter> invited you to join <space>" as the body, a `badge`,
and `data` of `accountId`, `invitedBy`, `kind: "spaceInvite"`, `spaceId`, and
`spaceName`.

`badge` is what an app's activity view would count: the recipient's
`activity` items not yet seen (muted conversations and spaces, and channels
left out of the inbox, don't count), plus their pending space invitations.
A device whose app registered its token with `inbox` (the kinds of rows
its Inbox lists: `chats`, `channels`, `threads`) counts activity about the
caller instead (`aboutYou`), plus each Inbox row of those kinds with
something unread: direct messages, groups, and channels that alert about
every message, and threads the caller is in with unread replies.
Only this PDS's data is counted, and a push knows only its own account, so
an app signed into several accounts should set the total itself while it
runs.

The default export is a normal Convex Component whose TypeScript type also
carries the Messages protocol and its `accounts@1` requirement.

Replies and threads ([`.plans/threads.md`](../../.plans/threads.md)): `send`
with `threadId` replies to that message, in its thread (threads are flat, so
naming a reply replies to its original). The thread's first reply shows in
the conversation; later ones come back with `threadOnly` and stay out of
`list`, unread counts, and the inbox. Every reply carries a `quote` of its
original. `messages.thread` pages a thread's replies with its original, and
`messages.threadSummaries` counts the replies of the messages on screen,
gathered from every member's PDS like reactions. The original's author,
everyone who replies, and anyone who turns a thread's bell on
(`messages.setThreadFollowed`) are in it: they get its pushes (the
`replies` and `threadReplies` notification settings) and, with
`activity({ threads: true })`, an Activity item per thread with new
replies. They hear of a thread at any alert level but `none`, and anyone a
reply @mentions hears of it too (its `mention` item only for apps that
ask for threads, since only they can open it). `messages.markThreadRead`
sees the thread and its mentions of the caller, and `messages.threadState`
is the caller's bell and read state.

Marking unread: `messages.markUnread` and `messages.markThreadUnread` give a
conversation or a thread an `unreadCount` of at least 1, and count it in the
badge, until the caller next reads it or sends in it. It's a flag beside
their place (`readAt`), which stays, so it works when the newest message is
their own, and nothing they've seen comes back as new.

Finding threads: `messages.threads` pages a conversation's threads, newest
reply first (`THREAD_PAGE_SIZE` at a time, or fewer with `limit`, older
than `before`), each with its original, its counts, and the caller's
place in it (`following`, `lastReadAt`, `unreadCount`). With `mine`, only
threads the caller follows. Like summaries, each member's PDS lists the replies it stores and apps add
them up. `messages.inboxThreads` lists the threads the caller follows
across conversations, newest reply first (at most `MAX_INBOX_THREADS`),
each with its conversation and newest reply, leaving out muted
conversations and channels left out of the inbox as `activity` does. A
thread whose bell the caller turned off isn't theirs in either. Unread
counts leave out a thread's first reply, which is read in the
conversation.
