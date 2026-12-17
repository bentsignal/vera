# Custom emoji (#167)

People add their own emoji and space owners add a space's emoji, in
reactions and in message text. Yours and those of every space you're in
are usable anywhere.

Status: built on #166 (the emoji sheet and editable quick row). Shawn
asked for message text in this PR after trying reactions, with ways in
to try out (below). Removed emoji stay in reactions already made.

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

- Your own: you add and remove them from More → your account → Emojis,
  or add one from the emoji sheet's + cell at the end of Your Emojis.
- A space's: its owner only (no admin roles yet, #168), from the space's
  screen → Emojis. Members see the list.
- Adding: pick an image from the library and crop it square (iOS's crop
  screen after the picker, Android's picker editor), name it (the field
  starts empty: file names made poor names), and the sheet closes; the emoji shows dimmed from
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
- Sheet (#166): "Your Emojis", in a channel the space's emoji, then
  every other space's you're in, as their own sections, first in the
  sheet (before Recently Used), with a person, a grid, and a stack icon
  on the section bar (the other spaces share the one stack button,
  "Your Spaces"); found by name in its search. Recently used can hold them too. Your Emojis always shows, and
  ends with a + cell that adds one (pick, crop, name), returning to the
  sheet with it there. Kept apart from the pencil, which edits the quick
  row.
- Quick row (#166): a custom emoji can be added to it like any other. A
  space's emoji in the row shows while you're in the space; one that was
  deleted drops out of the row.
- Native list: iOS already draws `imageUrl` reactions. Android chips gain
  image drawing; an older Android binary shows `:name:` text.

## Deleting, and people outside the space

- A deleted emoji leaves every picker. Reactions already made keep
  showing it, since they carry their own image URL, and the file stays (as
  with deleted messages' attachments). Tapping such a chip still adds
  yours.
- A space's emoji is offered to its members anywhere (Shawn asked, to
  send one space's emoji in another or a DM), so people outside the space
  can see it used. Anyone who sees one sees the image; it's never added
  to their picker.

## Native

`modules/media-tools` gains PNG output for the emoji shrink (optional:
a binary without it takes an image only if it's already within 256 KB),
and Android chips draw image reactions. Both compatible: "yes,
compatible".

## Message text

- The body keeps `:name:`; `send` and `editMessage` take
  `emoji: [{ id, name, url }]`, which the PDS keeps only for names the
  body writes, once each, at most `MAX_MESSAGE_EMOJI` (30), with a valid
  ID and https image (`messageEmojiIn`). Messages come back with `emoji`.
  Like reactions, any custom emoji may be named: the app offers yours,
  the channel's space's, then your other spaces', and where two share a
  name the first wins.
- The app names them at send (and on saving an edit) from the `:name:`s
  in the text (`usedEmoji`), yours first when a space has the same name.
- Ways in: typing `:` and two letters offers matching emoji in a row
  over the field (custom first, then Unicode); and a face button in the
  field, just left of send, opens the emoji sheet to put one in at the
  cursor. The send button always shows, dimmed until there's something
  to send, so the bottom right is always send, as in other apps (Shawn
  picked this after trying seven places in the real composer). For now the gap between the face and send is tried in five sizes
  (2 to 18 points; Developer section, and a strip over the composer in
  development builds), to be fixed at Shawn's pick and the setting removed.
- The field draws them too (`fieldEmoji`), each as one character, so the
  cursor steps over it and delete takes it whole, like a Unicode emoji.
  In the field a custom emoji is a private use character (U+E000 on),
  given out per emoji for the app's session (`field-emoji-text.ts`):
  typing a whole `:name:`, picking one, or opening a draft puts it in;
  saving the draft, reporting the text, and sending write `:name:` back,
  so nothing outside the field sees them. A hidden
  `MessageListFieldEmoji` beside the field tells native each character's
  image. Every composer's list counts (a thread's over a conversation's),
  since a character is the same emoji in all. Android sets a
  `ReplacementSpan` on it, checking before each draw too, since text set
  from JavaScript skips text watchers; iOS makes it clear,
  kerns it to the image's width, and lays the image over it. Binaries
  without `fieldEmoji` keep the `:name:` text.
- Native: a text span can carry `imageUrl`, drawn in place of its
  `:name:` at about the text's size (iOS an `NSTextAttachment`, Android a
  `ReplacementSpan`), loading once and redrawing, fading in (about 0.18
  seconds) when it loads after its text showed. Only custom emoji (up to
  three, with or without Unicode ones) are drawn large, like jumbo emoji.
  Binaries report `inlineEmoji`; on older ones the `:name:` shows and the
  message isn't drawn large.
- Previews, pushes, and quotes show `:name:`.
