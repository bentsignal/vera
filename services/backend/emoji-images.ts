import type { PdsRouterMutationRequest } from "@decentralized-convex/server";
import { emojiImageUnder } from "@decentralized-convex/messages";
import { ConvexError } from "convex/values";

// A custom emoji added here, and a space's or channel's photo or banner,
// has its image in this PDS's own media: the
// bunny.net CDN path uploads go to (convex/bunny.ts), or Convex file
// storage on a host without bunny.net (convex/files.ts). Checked by the
// PDS router before the write reaches the messages Component (pds.ts).
// Emoji added before this keep their images.

type Environment = (name: string) => string | null;

/** An address as `emojiImageUnder` compares it: origin and path. */
function base(address: string) {
  try {
    const url = new URL(address);
    return `${url.origin}${url.pathname}`;
  } catch {
    return null;
  }
}

/** The addresses this PDS's uploads are served under. */
export function mediaBases(environment: Environment) {
  const bases = new Array<string | null>();
  const cdnUrl = environment("BUNNY_CDN_URL");
  if (cdnUrl !== null) {
    // As files.ts makes them: `${cdnUrl}/${prefix}/<uuid>.<extension>`.
    const prefix = environment("BUNNY_PATH_PREFIX") ?? "media";
    bases.push(base(`${cdnUrl}/${prefix}/`));
  }
  for (const name of ["CONVEX_CLOUD_URL", "CONVEX_SITE_URL"]) {
    const deployment = environment(name);
    if (deployment !== null) {
      bases.push(base(`${new URL(deployment).origin}/api/storage/`));
    }
  }
  return bases.filter((each) => each !== null);
}

/** The picture fields each write checked here sets. */
const PICTURE_FIELDS: Readonly<Record<string, readonly string[]>> = {
  addCustomEmoji: ["url"],
  createChannel: ["photoUrl"],
  updateChannel: ["photoUrl"],
  updateSpace: ["photoUrl", "bannerUrl"],
};

/**
 * The picture addresses a write sets, and the code to refuse one with;
 * none for writes that set none (a null clears a picture).
 */
function setPictures({ operation, plugin }: PdsRouterMutationRequest) {
  if (plugin !== "messages") return null;
  const type: unknown = Reflect.get(Object(operation), "type");
  const fields = typeof type === "string" ? PICTURE_FIELDS[type] : undefined;
  if (fields === undefined) return null;
  const args: unknown = Reflect.get(Object(operation), "args");
  const urls = fields.flatMap((field) => {
    const url: unknown = Reflect.get(Object(args), field);
    if (url === undefined || url === null) return [];
    return [typeof url === "string" ? url : ""];
  });
  return {
    code:
      type === "addCustomEmoji" ? "EMOJI_IMAGE_NOT_LOCAL" : "PICTURE_NOT_LOCAL",
    // A custom emoji always has an image.
    urls: type === "addCustomEmoji" && urls.length === 0 ? [""] : urls,
  };
}

/**
 * The router's check (pds.ts): refuses a custom emoji whose image, or a
 * space or channel picture, isn't in this PDS's media, with
 * `EMOJI_IMAGE_NOT_LOCAL` or `PICTURE_NOT_LOCAL`.
 */
export function checkEmojiImage(
  request: PdsRouterMutationRequest,
  environment: Environment,
) {
  const set = setPictures(request);
  if (set === null) return;
  const bases = mediaBases(environment);
  if (set.urls.some((url) => !emojiImageUnder(url, bases))) {
    throw new ConvexError({ code: set.code });
  }
}
