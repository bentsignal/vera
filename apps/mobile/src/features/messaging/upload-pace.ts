// How far an upload looks to have come. The bytes a phone reports sent
// aren't always the bytes on the wire: iOS hands a whole file to the
// network at once and reports it all sent while it's still going, and
// some uploads report nothing. So the progress also moves at an estimated
// pace from the file's size, and stops short of the end until the server
// says the upload is done (the caller ends it then).

/** A slow-to-ordinary phone upload, in bytes a second (about 6 Mbps). */
const PACE_BYTES_PER_SECOND = 750_000;
/** The most an upload shows before the server confirms it. */
export const MAX_BEFORE_DONE = 0.95;

/**
 * The share of the upload to show, from 0 to `MAX_BEFORE_DONE`, after
 * `elapsed` seconds with `sent` bytes reported of `size`.
 */
export function uploadShare(sent: number, size: number, elapsed: number) {
  if (size <= 0) return 0;
  const expected = Math.max(1, size / PACE_BYTES_PER_SECOND);
  // Quick at first, then slower and slower, so a long upload never stops.
  const paced = MAX_BEFORE_DONE * (1 - Math.exp(-elapsed / expected));
  return Math.min(MAX_BEFORE_DONE, Math.max(sent / size, paced));
}
