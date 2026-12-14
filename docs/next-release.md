# Next release: extra steps

One-off steps the next release needs on top of the normal flow in
[releasing.md](releasing.md). The `vera-release` skill requires working
through this file. Do every step in order, and check each one's **Verify**
before moving on. A step that fails or can't be done blocks the release; tell
Shawn instead of skipping it.

`pnpm release plan` lists these steps, and production builds and updates
refuse to run until `--next-release-done` confirms the ones due by then are
done. After the release, open a PR that removes the finished steps (leave
the heading and intro so the file stays in place for the next release).

Adding steps: any PR whose release needs something beyond `pnpm release`
adds a section here in that PR (see AGENTS.md → Releases).

## Give Vera, the assistant, the Bot label

**When:** right after the production backend deploy that includes bot
accounts (#PR for `bot-accounts`). Run from `services/backend`:

```sh
npx convex run vera:setup --prod
```

It's safe to run again: it only adds what's missing, now including the
Bot label on `vera@vera.chat`'s profile (`bots.ts` → `ensureProfile`).

**Verify:** in the store app, Vera's conversation shows "Bot" beside its
name in the Inbox and the conversation header.
