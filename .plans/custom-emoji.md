# Custom emoji (#167)

People add their own emoji (usable anywhere) and space owners add a
space's emoji (usable in that space's channels). First for reactions;
message text follows in its own PR.

Status: built on #166 (the emoji sheet and editable quick row) for
reactions; message text is the follow-up below. Open questions sent to
Shawn, built with the defaults until he says otherwise: message text in
its own PR, and removed emoji stay in reactions already made.

## Where they live and how they federate

- **Images** upload like profile photos and attachments: to the owner's
  home PDS storage through `files.createUpload`, served as public CDN URLs.
  A user's emoji go to their home PDS; a space's go to the space's host,
  the PDS of the domain in its ID (`space:<domain>:<uuid>`), which today is
  its creator's home. Anyone on any server loads the image straight from
  the CDN.
- **Sets** are rows in the Messages Component (`customEmoji`: `emojiId`,
  `owner` = account or space ID, `name`, `url`, `addedBy`, `addedAt`).
  `messages.myEmoji` reads your own; `messages.spaceEmoji({ spaceId })`
  reads a space's, members only. Both are home-PDS queries like every other
  space query. When spaces federate, `spaceEmoji` goes to the space's host
  and is believed only from it.
- **Uses carry a snapshot.** A reaction stores the emoji's `:name:`, its
  ID (`<owner>/<emojiId>`), and its image URL. Rendering never needs a
  lookup on another server, and reactions stay believed from the reactor's
  PDS (docs/architecture.md). The PDS checks the shape (name, ID, https
  URL), not where the emoji came from, the same way it takes any emoji
  string today; the app only offers emoji where they're allowed.

## Who manages them

- Your own: you add and remove them from More → Emoji (with two or more
  accounts, it asks whose).
- A space's: its owner only (no admin roles yet, #168), from the space's
  screen → Emoji. Members see the list.
- Adding: pick an image from the library and crop it square (iOS's crop
  screen after the picker, Android's picker editor), name it (suggested
  from the file name), and the sheet closes; the emoji shows dimmed from
  the device while it uploads, then from the set. Before adding, tapping
  the preview crops it again (iOS from the picked image; Android picks
  again). Removing: each row has an ellipsis; tapping the row offers
  Remove.

## Limits

- Name: 2–32 characters, `a-z`, `0-9`, `_`; unique within its set.
- 50 per account, 100 per space.
- Image: PNG, GIF, WebP, or JPEG, at most 256 KB. The app shrinks it to
  fit 128 px as PNG, keeping transparency. It's cropped square when
  added, and drawn fitted in a square. A GIF shows its first frame.
- Upload: `files.createUpload` takes `purpose: "emoji"`: images only, the
  256 KB limit enforced by the same after-upload check as #364, counted in
  the same daily allowance.

## Reactions

- In the app, one string stands for any reaction emoji (`emojiToken` in
  `apps/mobile/src/features/emoji-picker/custom-emoji.ts`): the emoji, or
  a custom emoji's `:name:`, ID, and image, tab-separated. Reaction
  summaries, pending toggles, the quick row, and recents key on it.
- `messages.react` takes `custom: { id, url }` with `emoji: ":name:"`.
  Reactions come back with `custom`. New apps group by `custom.id` and
  draw the image; older apps see a `:name:` chip, and the push says
  "Reacted :name: to …". `MAX_EMOJI_LENGTH` stays 16: a reaction with
  `custom` is checked as `:name:` instead.
- Sheet (#166): "Your emoji" and, in a channel, the space's emoji, as
  their own sections, first in the sheet (before Recently Used), their
  section bar tabs showing the set's first emoji; found by name in its
  search. Recently used can hold them too.
- Quick row (#166): a custom emoji can be added to it like any other. A
  space's emoji in the row shows only in that space's channels; one that
  was deleted drops out of the row.
- Native list: iOS already draws `imageUrl` reactions. Android chips gain
  image drawing; an older Android binary shows `:name:` text.

## Deleting, and people outside the space

- A deleted emoji leaves every picker. Reactions already made keep
  showing it, since they carry their own image URL, and the file stays (as
  with deleted messages' attachments). Tapping such a chip still adds
  yours.
- A space's emoji is offered only in that space's channels, so only
  people who can read those see it used. Anyone who does see one sees the
  image; it's never added to their picker.

## Native

`modules/media-tools` gains PNG output for the emoji shrink (optional:
a binary without it takes an image only if it's already within 256 KB),
and Android chips draw image reactions. Both compatible: "yes,
compatible".

## Message text (follow-up PR)

Body keeps `:name:`; the message carries `emoji: [{ name, id, url }]`,
kept by the PDS only for names in the body, the way `mentions` work.
Older apps show `:name:`. Needs inline images in native text on iOS and
Android and `:` suggestions in the composer, so it's a PR of its own.
