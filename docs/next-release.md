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

## Message search (#170)

Before deploying the backend, check the hosted privacy notice covers
message search. The hosted PDS sends private message text (including
existing history) and search terms through the Convex AI Gateway to
OpenAI with zero data retention requested. The PDS stores the resulting
message vectors. If the notice isn't ready, keep keyword search available
and turn off semantic search before deploying. From `services/backend` run
`npx convex env set --prod SEMANTIC_SEARCH 0`. Once covered, enable it
with `npx convex env set --prod SEMANTIC_SEARCH 1`. An unset variable on
`vera.chat` defaults to enabled.

**Verify** the intended setting with `npx convex env get --prod SEMANTIC_SEARCH`.
After deploy, check that a new test message appears by keyword. When
enabled, check the `messageSearch:build` runs for gateway errors and
confirm a paraphrase also finds the message after the worker catches up.
