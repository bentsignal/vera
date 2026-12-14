// Marking a conversation or thread read while it's open. Every mark is a
// write the PDS answers by rerunning the reader's queries that show read
// state, so in a busy conversation it follows the newest message at most
// once every `MARK_READ_EVERY_MS`, always ending on the newest. Only what
// shows while the app is in front counts: a PDS doesn't push a message
// to someone it heard read it (see `setReading`).

/** The least time between two marks. */
export const MARK_READ_EVERY_MS = 2000;

export interface MarkState {
  /** How far it was last marked read, and when. */
  readonly readAt: number;
  readonly markedAt: number;
}

/**
 * What to do now that the newest message is `newest`: mark it read
 * (`now`), wait until the time returned and ask again, or nothing.
 */
export function nextMark(state: MarkState, newest: number, now: number) {
  if (newest <= state.readAt) return undefined;
  const wakeAt = state.markedAt + MARK_READ_EVERY_MS;
  return now >= wakeAt ? ("now" as const) : wakeAt;
}
