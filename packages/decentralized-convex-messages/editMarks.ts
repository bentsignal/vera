/** An edit this soon after sending fixes a typo, and isn't marked. */
export const QUICK_EDIT_MS = 10_000;

/**
 * A message's `editedAt` once its text changes at `now`: unmarked (or as
 * it was) for a quick fix, or else `now`. Apps show an edit with this
 * before their PDS answers, so both agree.
 */
export function editedAtAfter(
  message: { readonly editedAt?: number; readonly sentAt: number },
  now: number,
) {
  return now - message.sentAt <= QUICK_EDIT_MS ? message.editedAt : now;
}
