// What the PDS accepts as an attachment upload. The app imports these too
// (`@vera/backend/upload-limits`), so it can turn an item away when it's
// picked instead of failing after the person taps Send. Plain functions, so
// they can be tested without Convex (the PDS side is convex/files.ts).

/** The largest upload, of any kind of attachment, in bytes. */
export const MAX_UPLOAD_BYTES = 50_000_000;

/**
 * The longest video the app lets you send. Only the app checks it, when a
 * video is picked; the PDS limits uploads by size alone.
 */
export const MAX_VIDEO_SECONDS = 60;

export type UploadKind = "file" | "image" | "video";

/**
 * The largest custom emoji image, in bytes. The app sends them as small
 * PNGs (128 pixels square), far under this.
 */
export const MAX_EMOJI_BYTES = 256_000;

/** The kinds of image a custom emoji can be. */
export const EMOJI_CONTENT_TYPES = [
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

/** What an upload is for: an attachment (the default), or a custom emoji. */
export type UploadPurpose = "attachment" | "emoji";

/** The largest upload for a purpose, in bytes. */
export function maxUploadBytes(purpose: UploadPurpose = "attachment") {
  return purpose === "emoji" ? MAX_EMOJI_BYTES : MAX_UPLOAD_BYTES;
}

/** Whether a custom emoji can be stored as this Content-Type. */
export function emojiContentType(contentType: string) {
  return EMOJI_CONTENT_TYPES.some((type) => type === contentType);
}

/** The most one account can upload in any `UPLOAD_WINDOW_MS`. */
export const UPLOAD_WINDOW_BYTES = 2_000_000_000;
export const UPLOAD_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * The most uploads one account can have started and not yet had checked
 * (one upload address's lifetime). Ten attachments with a poster each is
 * twenty.
 */
export const MAX_UNCHECKED_UPLOADS = 40;

/**
 * Whether the PDS takes an upload of `size` bytes. A size of 0 means the
 * app didn't know it: app versions before 2026-10 always sent 0 for a
 * video's poster frame, and turning those away made every video fail.
 */
export function uploadSizeAllowed(size: number, max = MAX_UPLOAD_BYTES) {
  return Number.isInteger(size) && size >= 0 && size <= max;
}

/** One upload an account started, as the PDS counts it. */
export interface UploadRecord {
  /** The real size once checked. Pending uploads count as the full limit. */
  bytes: number;
  checked: boolean;
  createdAt: number;
  /** The most it may be (`maxUploadBytes`); the full limit if absent. */
  maxBytes?: number;
  /** It came out bigger than the limit, so it was deleted. */
  oversize?: boolean;
}

export type UploadRefusal = "UPLOAD_LIMIT_REACHED" | "UPLOAD_TOO_LARGE";

/**
 * Whether an account may start another upload of at most `max` bytes,
 * given what it started in the last `UPLOAD_WINDOW_MS`: null, or why not.
 */
export function uploadRefusal(
  recent: readonly UploadRecord[],
  size: number,
  now: number,
  max = MAX_UPLOAD_BYTES,
): UploadRefusal | null {
  if (!uploadSizeAllowed(size, max)) return "UPLOAD_TOO_LARGE";
  const inWindow = recent.filter(
    (upload) => upload.createdAt > now - UPLOAD_WINDOW_MS,
  );
  // An upload over the per-file limit stops the account for the day.
  if (inWindow.some((upload) => upload.oversize === true)) {
    return "UPLOAD_LIMIT_REACHED";
  }
  if (
    inWindow.filter((upload) => !upload.checked).length >= MAX_UNCHECKED_UPLOADS
  ) {
    return "UPLOAD_LIMIT_REACHED";
  }
  // Reserve room for a whole file, including for pending rows written by
  // older servers that recorded only the size the app reported.
  const used = inWindow.reduce(
    (total, upload) =>
      total +
      (upload.checked ? upload.bytes : (upload.maxBytes ?? MAX_UPLOAD_BYTES)),
    0,
  );
  if (used + max > UPLOAD_WINDOW_BYTES) {
    return "UPLOAD_LIMIT_REACHED";
  }
  return null;
}

/**
 * Whether an upload that landed at `actual` bytes went over the limit for
 * any upload, which stops the account for the day.
 */
export function uploadOversize(actual: number) {
  return actual > MAX_UPLOAD_BYTES;
}

/**
 * Whether an upload that landed at `actual` bytes has to go: it's bigger
 * than its purpose allows (`maxBytes`, or any upload's limit).
 */
export function uploadTooBig(actual: number, maxBytes = MAX_UPLOAD_BYTES) {
  return actual > Math.min(maxBytes, MAX_UPLOAD_BYTES);
}

/**
 * The signed-in account's address when it belongs to this PDS's own
 * domain, or null (signed out, or someone from another server).
 */
export function localAccountId(
  identity: Readonly<Record<string, unknown>> | null,
  domain: string,
) {
  if (identity === null || identity.federated === true) return null;
  const { accountId } = identity;
  if (typeof accountId !== "string") return null;
  const separator = accountId.lastIndexOf("@");
  return separator > 0 &&
    accountId.slice(separator + 1).toLowerCase() === domain.toLowerCase()
    ? accountId
    : null;
}

/**
 * The Content-Type to store an upload under. The CDN decides what a
 * browser may show by it (infra/media-cdn), so anything unusual becomes a
 * plain download.
 */
export function uploadContentType(mimeType: string) {
  const type = mimeType.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9!#$&^_.+-]{0,63}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,127}$/.test(
    type,
  )
    ? type
    : "application/octet-stream";
}

/** The file extension to store an upload under, from its name. */
export function uploadExtension(name: string) {
  const match = /\.([a-z0-9]{1,8})$/i.exec(name);
  return match?.[1]?.toLowerCase() ?? "bin";
}
