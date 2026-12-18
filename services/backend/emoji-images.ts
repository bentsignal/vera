import type { PdsRouterMutationRequest } from "@decentralized-convex/server";
import { emojiImageUnder } from "@decentralized-convex/messages";
import { ConvexError } from "convex/values";

// A custom emoji added here has its image in this PDS's own media: the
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

/** The image address of an `addCustomEmoji`, or null for anything else. */
function addedImage({ operation, plugin }: PdsRouterMutationRequest) {
  if (plugin !== "messages") return null;
  const type: unknown = Reflect.get(Object(operation), "type");
  if (type !== "addCustomEmoji") return null;
  const url: unknown = Reflect.get(
    Object(Reflect.get(Object(operation), "args")),
    "url",
  );
  return typeof url === "string" ? url : "";
}

/**
 * The router's check (pds.ts): refuses a custom emoji whose image isn't
 * in this PDS's media with `EMOJI_IMAGE_NOT_LOCAL`.
 */
export function checkEmojiImage(
  request: PdsRouterMutationRequest,
  environment: Environment,
) {
  const url = addedImage(request);
  if (url === null) return;
  if (!emojiImageUnder(url, mediaBases(environment))) {
    throw new ConvexError({ code: "EMOJI_IMAGE_NOT_LOCAL" });
  }
}
