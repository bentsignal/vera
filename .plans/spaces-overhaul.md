# Spaces overhaul

Status: plan. Shawn's answers from 2026-12-18 and 2026-12-20 are folded in below;
approved to build on 2026-12-20.

Shawn's view: spaces feel like a placeholder. A space's page lists
everything it knows at once, so nobody goes there. This push gives spaces
roles and permissions, photos and banners, a landing page worth opening,
and channel defaults for people who join later.

## Issues

| Issue                            | In this push                                                                                                                     | PR that says `Fixes` |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| #168 admins who can add channels | Yes: roles with a Manage Channels permission                                                                                     | #405                 |
| #169 collapse the members list   | Yes: Members becomes its own page                                                                                                | #405                 |
| #237 muted bell too far left     | Yes: the channel row is redone for the Channels page                                                                             | #405                 |
| #262 icons and banners           | Space photo, banner, channel photos: yes. Group chat photos, a personal picture override, personal channel nicknames: no (below) | none; stays open     |
| #177 big hashtags in the Inbox   | Yes: channels can have photos. Ones without keep today's gray hashtag (Shawn: that's the answer)                                 | #405                 |
| #240 vote to delete a message    | No (below)                                                                                                                       | none                 |

**Out, and why:**

- **Group chat photos** (#262). Groups live on their creator's server
  with members anywhere, and have no roles. It reuses the photo upload
  built here, so it's a small follow-up PR, not part of this push.
- **Personal picture override and personal channel nicknames** (#262).
  These are per-account settings on your own server, a different feature
  from what a space shows everyone. Follow-up.
- **Voting to delete a message** (#240). A message lives on its author's
  server, which the space's host can't delete from; a vote needs rules
  (who votes, how many) nobody has chosen. Roles are what it would build
  on later, likely as a Moderate Messages permission. Out.
- **Transferring ownership, deleting a space, reordering channels.** Not
  asked for. A space still has exactly one owner, who can't leave.

## Which server decides

A space lives on its host: the server named in its ID
(`space:<domain>:<uuid>`), today its creator's home. The host stores the
space, its members, roles, channels, photos and settings, and **only the
host checks permissions**, on every space write, in the Messages plugin.

This fits #365's rule ("a server is believed only about its own
accounts"). A role isn't a claim about an account the way a profile or a
message is; it's the space's own data, about who may change the space,
and the space belongs to its host. Spaces are already "home PDS only" in
`docs/architecture.md` (never gathered from other servers), so:

- another server can't hand anyone a role or permission in a space it
  doesn't host, because nothing it says about the space is read;
- a member's own server can't grant them anything either;
- roles can name accounts on any server. The host keeps and enforces them.

Space writes go to the caller's home server, and photo uploads go only
to an account's own server (#364). So a member whose home isn't the host
can't change the space today, whatever their role. The app hides
controls it can't use for them, the way #396 hides Add Emoji
(`addsToSpaceEmoji`). Roles given to such members start to work when
space writes go to the host (a later change; nothing here blocks it).

## Roles and permissions

### Permissions

| Permission       | Lets you                                                                                          | Everyone (default) |
| ---------------- | ------------------------------------------------------------------------------------------------- | ------------------ |
| `editSpace`      | Change the space's name, photo and banner                                                         | no                 |
| `manageChannels` | Add, rename and delete channels; set their photos; pin them for everyone; set new-member defaults | no                 |
| `invite`         | Invite people and make invite links                                                               | **yes**            |
| `manageInvites`  | See and delete everyone's invite links                                                            | no                 |
| `addEmoji`       | Add to the space's custom emoji                                                                   | **yes**            |
| `manageEmoji`    | Remove anyone's custom emoji                                                                      | no                 |
| `removeMembers`  | Remove people from the space                                                                      | no                 |
| `manageRoles`    | Make, change and hand out roles below your own                                                    | no                 |

#396's rule becomes the defaults: Everyone has `addEmoji`, and removal
needs `manageEmoji` (the owner has every permission). Today's invite
rule ("any member") becomes Everyone's default `invite`, which the owner
can turn off.

### Roles

Like Discord: an Everyone section, and roles stacked on top of it.

- **Owner**: the creator. Every permission, always. One per space; can't
  leave or be removed. Shown as a badge on the member, not a role you
  edit.
- **Everyone**: every member. Its permissions are the space's base set
  (`everyonePermissions`), editable by the owner and by anyone with
  `manageRoles` (within what they hold). This is where "anyone can
  invite" is turned off.
- **Roles**: a name and a set of permissions, in order. New spaces start
  with one, **Admin**, with nobody in it. Older spaces start with none.
- **Several roles per member.** A member's permissions are Everyone's
  plus every role they have.
- **Administrator switch.** Each role has one at the top of its
  permissions. Turning it on turns every other switch on; turning it off
  turns them all off; turning any one off turns it off. So the switches
  always show what the role can actually do. A role with it on (`admin`)
  also gets any permission added in a later version. Admin starts with it
  on.

Rank comes from the role list's order: Owner, then each member's highest
role, then people with no role. With `manageRoles` you can change,
delete, and hand out only roles below your highest, and grant only
permissions you hold (Administrator only if you have it, and only as the
owner when the owner turns on "Only You Can Give Administrator" in
Roles). With
`removeMembers` you can remove only people ranked below you. Two admins
can't remove each other; the owner can remove anyone.

### Data model (Messages plugin)

```ts
spaceRoles: defineTable({
  spaceId: v.string(),
  roleId: v.string(),          // app-made (createdId), so it shows at once
  name: v.string(),
  admin: v.optional(v.boolean()),   // every permission, later ones too
  permissions: v.array(v.string()),
  position: v.number(),             // 0 ranks highest
})
  .index("by_role", ["roleId"])
  .index("by_space_position", ["spaceId", "position"]),

spaces: { ...,
  everyonePermissions: v.optional(v.array(v.string())), // absent: invite, addEmoji
  photoUrl: v.optional(v.string()),
  bannerUrl: v.optional(v.string()),
}

spaceMembers: { ..., roleIds: v.optional(v.array(v.string())) } // `role` stays owner|member
```

One helper replaces `requireSpaceRole(…, "owner")` in every write:
`requirePermission(ctx, spaceId, self, permission)`, failing with
`SPACE_PERMISSION_REQUIRED`. It reads the member, their roles, and the
space. A space has few roles, so it reads them all with one index range.
Deleting a role takes it off its members in a batch job, like leaving a
space.

### Protocol

All additions; nothing removed or renamed.

- `space` gains `permissions` (the caller's own, as names), `roleIds`,
  `photoUrl`, `bannerUrl`, and `everyonePermissions`. `spaceMember` gains
  `roleIds`.
- New query `spaceRoles({ spaceId })`: the roles in order (members only).
- New mutations: `updateSpace({ spaceId, name?, photoUrl?, bannerUrl? })`
  (null clears a picture; `renameSpace` stays for older apps),
  `setEveryonePermissions`, `createSpaceRole`, `updateSpaceRole` (name,
  admin, permissions, position), `deleteSpaceRole`, and
  `setSpaceMemberRole({ spaceId, accountId, roleId, on })`.
- Permission names are `v.array(v.string())`, not a union of literals, so
  a newer server can add a permission without older apps failing to read
  a space. Servers refuse names they don't know on writes; apps ignore
  names they don't know on reads.

## Older apps and other servers

Following `docs/versioning.md`: 0.1.0 is unreleased, so these contract
changes land in 0.1.0 without a `lastChanged` bump, and stay backward
compatible. No `BREAKING_VERSION` raise is expected in any PR.

**Older apps on a newer server.**

- `role` stays `owner` or `member`. An admin shows as a member in an
  older app, which then hides the controls it gates on `owner` (Add
  Channel, Remove). They still have the permissions; they use them from
  an updated app. Nothing an older app shows is wrong, only incomplete.
- An older app offers Create Invite Link and invites to every member.
  If the owner turned invites off, the server refuses, and the app shows
  its existing "Couldn't Create Link" alert.
- A channel an older app makes starts hidden from new members' Inboxes
  and muted, as every new channel does (see "Channel defaults").
- Photos, banners and pinned channels: older apps don't show them.

**A newer app on an older server** (any host that hasn't updated, or the
moments during a release): `permissions` is missing, so the app works
them out from `role` as the rules stand today: the owner has everything,
everyone else can invite and add emoji. Space screens look as they do now,
with no Roles row and no photos.

**A newer server than the app knows**: unknown permission names are
ignored, so the app shows less, never more.

## Photos and banners

Stored like custom emoji images (`.plans/custom-emoji.md`): uploaded to
the **space's host's media** with `files.createUpload`, served from the
CDN, with the address stored on the space or channel. Only the host's
own accounts can upload there (#364), so the app shows the photo
controls to members with the permission whose home is the host.

|               | Crop   | The app sends                                   | The server accepts (`purpose`)          |
| ------------- | ------ | ----------------------------------------------- | --------------------------------------- |
| Space photo   | square | 512 × 512 JPEG, quality 0.8 (about 50–100 KB)   | `"photo"`: JPEG, PNG, WebP, up to 1 MB  |
| Channel photo | square | same                                            | `"photo"`                               |
| Banner        | 2 : 1  | 1600 × 800 JPEG, quality 0.8 (about 150–300 KB) | `"banner"`: JPEG, PNG, WebP, up to 2 MB |

- Upload checks from #364 apply: the size check after upload, the 2 GB
  daily allowance, local accounts only.
- The PDS router's check that an emoji's image is in this server's media
  (`services/backend/emoji-images.ts`) widens to `updateSpace`,
  `createChannel` and `updateChannel` picture addresses.
- Shrinking uses `modules/media-tools` where the build has it; a build
  without it sends the cropped picture if it's under the limit, or says
  to update Vera (the emoji flow does the same). No native change.
- A replaced picture's old file stays in storage, like a removed emoji's.
  Cleaning those up is a later storage task.

## Screens

### Space page (landing)

From the top:

1. **Header.** With a banner: the banner runs from the very top of the
   screen (under the status bar and a transparent navigation bar) down
   to the space's name, with the photo overlapping its bottom edge and
   the name below. Without a banner: the space's name as large text, with
   the photo beside it when there is one. The navigation title appears
   once the header scrolls away.
2. **Create Invite** button, for anyone with `invite`. Makes a link and
   opens it to share, as Create Invite Link does now.
3. **Pinned channels**, in two sections whose titles collapse them: Space
   Pins, then Your Pins (see Pins below), each a row that opens the
   channel. A section without channels isn't shown, so new members see
   only Space Pins. New spaces pin #general. With nothing pinned (every
   space today), it shows the first channel by position.
4. **Rows**, each pushing its own page, styled like the Emojis row:
   Text Channels (count), Members (count), Notifications (your current
   level as the value), Invite Links (for anyone with `invite` or
   `manageInvites`), Emojis, Roles (for `manageRoles`), Space Settings
   (for `editSpace`).
5. **Leave Space** (not for the owner).

### Text Channels

Every channel by position, with a search field (`useSearchText`,
`useSearchQuery`; the host searches channel names with a search index, so
big spaces work). Rows show the channel's photo or a hashtag, the name, a
pin for pinned ones, and the bell and unread badge flush right (#237).
An Add button in the header for `manageChannels`. Touch and hold keeps
today's menu (Show in Inbox, alerts), plus Pin, and Pin for Everyone,
Settings, and Delete for managers.

### Channel settings (managers)

Reached from the channel's menu, and from its info screen through a copy
of the route outside Home's stack (`channel-settings`; the space's own
would jump tabs). Name, photo, Pin for
Everyone, and **For New Members**: Show in Inbox (at most three
channels; see below) and Start Muted. The new-channel screen has the same
toggles, starting at hidden and muted.

### Members

A search field (the host matches addresses; names of members already
loaded match too, since names live on each member's own server), then
members with their role under the address, and invited people. Add
People in the header for `invite`. Tapping someone opens a sheet:
View Profile, Roles (for `manageRoles`: switch on or off each role below
your own), Remove from Space (for `removeMembers`, people below you).
Closes #169.

### Notifications

Your level for the whole space (today's "Notify Me About"), then each
channel with its own level and Show in Inbox, so you can set them in one
place instead of holding down each row.

### Invite Links

The list of live links (yours, or everyone's with `manageInvites`), each
opening today's link screen. A Create Invite Link row at the top.

### Roles

Everyone at the top, then the roles in order. Tapping one opens its name,
the Administrator switch, its permissions as switches, and (for a role)
its members with Add. New Role in the header. Drag to reorder roles you
rank above.

As built in #405: a role's page has its name, Administrator, and
permissions; members get roles from their own Roles page (tap them in
Members). Listing a role's members and dragging to reorder are left for
later; the server already supports reordering (`updateSpaceRole`'s
`position`).

### After Shawn's first look (#405)

- Create Invite is an icon in the space page's header, not a button at the
  top of the page. Space Settings and Roles have their own card.
- The banner reaches the top of the screen, and the space's name moves
  into the header as it scrolls away.
- Channels are squircles everywhere, like spaces; people and groups stay
  circles. Shawn tried this in the Inbox and is keeping it.
- Notifications has one row per channel, whose menu sets its alerts and
  Show in Inbox.
- Roles have a color (`color`, `#RRGGBB`) and show how many hold them.
  Members lists the owner and highest roles first.
- A channel can be made with a photo (`createChannel`'s `photoUrl`).
- **Pins** are two lists that never change each other (Shawn, after
  trying them in one: "I just edited my list. Why did it change?").
  `manageChannels` pins up to 3 channels for everyone, and nobody else can
  change those. Anyone pins as many as they like for themselves; a channel
  can be in both. Each list has its own Edit page, and which are
  collapsed is kept on the device.
- **Order.** The Edit page has the list's channels on top, to drag into
  any order, over the rest to add. `manageChannels` drags the whole
  channel list into order from Text Channels, for everyone. Pins and the
  channel list are ordered separately.
- iOS lists reorder themselves (`List.ForEach`). Compose's can't, so
  Android has its own drag list (`components/drag-list.tsx`). A library
  for it would have changed the lockfile enough to need a native build.
- **A profile opened from a space** (its channels, their info, or
  Members) has the person's Roles there and Remove from Space, for those
  who may. Profiles are due their own overhaul later.
- Rows are spaced as iOS spaces its own (`ListItem`): icons are native
  labels, centered in one column at the text's size, and photos are
  centered between the card's edge and the label. Icon and photo rows'
  labels line up.
- A space opened from a list shows from what the list has (`useSpace`),
  so its header doesn't change once the space itself loads.
- Home's space rows show how many members, not how many channels, and the
  account when several are signed in.

### Space Settings

Name, photo, banner (pick, crop, remove).

### Elsewhere

- **Home's space list**: the space photo replaces the letter tile.
- **Join sheet and invitations**: show the space's photo
  (`spaceInviteLinkPreview` and `spaceInvite` gain `photoUrl`).
- **Channel conversation header and Inbox rows**: the channel's photo
  (see below).

## Channel photos

`conversations` gains `photoUrl` for channels; `channel` and
`conversation` results carry it, and `conversation` also carries the
space's photo for channels (`spacePhotoUrl`).

Inbox row, channel header and Activity show the channel's photo, or
without one today's gray circle with a hashtag (Shawn's call; a space
photo fallback may come later). This is the answer to #177.

## Channel defaults for new members

Spaces are meant to stand in for a Discord server, which can have
dozens of channels. Joining one must not flood your Inbox: you'd have to
hide and mute two dozen channels by hand. So a new member starts with
only a few channels in their Inbox, and finds the rest on the space's
page, where they can add any of them to their Inbox themselves.

Each channel has two settings for new members:

- **Show in Inbox** (`joinShowsInInbox`): **at most three channels** in a
  space. The server refuses a fourth (`TOO_MANY_INBOX_CHANNELS`); the app
  says to turn one off first. The limit is a start: easier to lift later
  if people complain than to add once spaces rely on more.
- **Start Muted** (`joinMuted`): any number. Muted means Nothing (`none`),
  as everywhere in Vera.

**Every channel that exists today is grandfathered**: it keeps showing in
new members' Inboxes, unmuted, as now (absent settings mean shown and
unmuted). Grandfathered channels count toward the three, so a space with
more can't turn on another until it's under three, but nothing it has is
turned off.

**New channels start out of the Inbox and muted.** The new-channel screen
shows both switches plainly, so whoever creates it can turn Show in Inbox
on right there (within the three). `createChannel` stores both settings
on every new channel, so one from an older app (which can't send them)
starts hidden and muted too; a manager can change it from the updated
app. A new space's #general shows and isn't muted.

- **They apply when someone joins.** The join job (`inboxMembers.join`)
  already writes one Inbox row per channel for the new member; it now
  also writes their member row for each channel: left out of the Inbox
  where the channel says so, and muted where it says so. These are
  exactly the rows the member would have written by changing those
  settings themselves, so every app, older ones included, shows them
  correctly and the member can change them any time.
- **A new channel** applies its settings to everyone in the space at the
  time (the channel is new to them too); the batch job that lists it in
  their Inboxes (`addChannel`) writes them.
- **Changing a setting changes nobody's own settings.** It only changes
  what later joiners start with. Nothing reads it after the join.
- A channel's own setting wins over the member's space-wide level, so a
  default-muted channel stays muted if the member later sets the whole
  space to All. That matches how a channel muted by hand behaves today.

## Pull request

One pull request, #405 (Shawn, 2026-12-20: "Spaces overhaul is one
thing"), on one isolated backend, built in this order:

1. Space permissions: roles tables, `requirePermission` in every space
   write, `permissions` in `space`, the fallback for older servers,
   Everyone's defaults, emoji folded in.
2. Space page: Create Invite, pinned channels, rows that push Text
   Channels, Members, Notifications, Invite Links; channel and member
   search on the host.
3. Roles: Roles page, role editor with the Administrator switch, the
   member sheet's Roles, Everyone's permissions.
4. Space photo and banner: upload purposes, the router's media check,
   Space Settings, the banner header, photos on Home, the join sheet and
   invitations.
5. Channel photos: channel settings, channel rows, Inbox rows,
   conversation header, Activity.
6. Channel defaults for new members: the two settings, the three-channel
   limit, the join and new-channel jobs, the toggles.

It says `Fixes #168`, `Fixes #169`, `Fixes #177`, and `Fixes #237`, with
before and after screenshots for each screen it changes.

## Decided with Shawn (2026-12-18)

- Start Muted means Nothing (`none`).
- Only a few channels reach a new member's Inbox: at most three per
  space, for now. Members add others themselves. Today's channels are
  grandfathered (still shown, unmuted); new channels start hidden and
  muted, with Show in Inbox easy to turn on when creating one.
- Several roles per member, under an Everyone section, as in Discord.
- New spaces start with an empty Admin role. Its Administrator switch
  turns every other permission on or off, so no switch shows something
  the role can't do.
- Channels without a photo keep the gray hashtag. Channel photos are the
  answer to #177, which this PR closes.
