import type { BunnyStorageConfig } from "./convex/bunny.ts";
import {
  deleteStorageObject,
  storageObjectSize,
  UPLOAD_URL_LIFETIME_SECONDS,
} from "./convex/bunny.ts";
import { uploadOversize, uploadTooBig } from "./upload-limits.ts";

const HOUR = 60 * 60 * 1000;
export const FIRST_CHECK_MS = UPLOAD_URL_LIFETIME_SECONDS * 1000 + 60_000;
export const RECHECK_MS = HOUR;

// Delays from the preceding check. Keep looking for a missing file until
// about 22 hours after signing, leaving room for retries and a recheck
// before clearOld can remove the row at 25 hours.
const MISSING_DELAYS = [HOUR, 6 * HOUR, 15 * HOUR];
const ERROR_DELAYS = [60_000, 5 * 60_000, 10 * 60_000];

/** Apply one observation to the current row in the settlement transaction. */
export function uploadSettlement(
  upload: { bytes: number; checked: boolean; path?: string },
  bytes: number | null,
) {
  // Don't overwrite completeUpload, turn a deletion into a refund, or
  // write a second time for an unchanged measurement.
  if (
    upload.checked &&
    (upload.path === undefined || bytes === null || bytes === upload.bytes)
  ) {
    return null;
  }
  return {
    recheck: !upload.checked && upload.path !== undefined && bytes !== null,
    patch: {
      bytes: bytes ?? 0,
      checked: true,
      ...(bytes !== null && uploadOversize(bytes) && { oversize: true }),
    },
  };
}

interface UploadCheck {
  attempt: number;
  retry?: number;
}

/** A missing file and a failed storage request have different retry budgets. */
export async function checkStoredUpload(
  storage: BunnyStorageConfig | null,
  path: string,
  {
    attempt,
    retry = 0,
    checked,
    maxBytes,
    settle,
    schedule,
  }: UploadCheck & {
    checked: boolean;
    /** The most this upload may be (`maxUploadBytes`). */
    maxBytes?: number;
    settle: (bytes: number | null) => Promise<void>;
    schedule: (delay: number, next: UploadCheck) => Promise<void>;
  },
) {
  try {
    if (storage === null) throw new Error("Upload storage unavailable");
    const size = await storageObjectSize(storage, path);
    if (size === null) {
      // A deleted file stays counted, including after an ambiguous DELETE.
      if (checked) return;
      const delay = MISSING_DELAYS.at(attempt);
      if (delay !== undefined) {
        await schedule(delay, { attempt: attempt + 1 });
        return;
      }
    }
    // Record the size before cleanup. If deletion fails, the next check
    // reads the object again and only deletes it if it's still too big.
    await settle(size);
    if (size !== null && uploadTooBig(size, maxBytes)) {
      await deleteStorageObject(storage, path);
    }
  } catch (error) {
    const delay = ERROR_DELAYS.at(retry);
    if (delay === undefined) throw error;
    await schedule(delay, { attempt, retry: retry + 1 });
  }
}
