import type { LinkPreview } from "./shapes.ts";

// Sites whose Open Graph tags don't make a good card on their own.

/** The ID of the tweet an x.com or twitter.com link points at. */
export function tweetId(link: string) {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return undefined;
  }
  const host = url.hostname.toLowerCase().replace(/^(?:www|mobile)\./, "");
  if (host !== "x.com" && host !== "twitter.com") return undefined;
  // /<user>/status/<id>, /i/status/<id>, or /i/web/status/<id>
  return /^\/(?:[^/]+|i\/web)\/status(?:es)?\/(\d{1,25})(?:\/|$)/.exec(
    url.pathname,
  )?.[1];
}

/** The tweet's page. It redirects to the one with its author's handle. */
export function tweetUrl(id: string) {
  return `https://x.com/i/status/${id}`;
}

/** "NASA (@NASA)", before " on X" or a line of like and reply counts. */
const TWEET_AUTHOR = /^.+\(@(\w+)\)/su;

/**
 * A tweet's page, from its meta tags, as a card: its author, its text, and
 * its photo, link image, or video's poster (X draws a play button on it).
 * Null when the page has no tweet: a deleted or protected one's is titled
 * "X" or "Post Not Found", sometimes with a 200.
 */
export function tweetPreview(
  tags: ReadonlyMap<string, string>,
  id: string,
): LinkPreview | null {
  const author = TWEET_AUTHOR.exec(tags.get("og:title") ?? "");
  const [title, handle] = author ?? [];
  if (title === undefined || handle === undefined) return null;
  const image = tags.get("og:image");
  return {
    description: tweetText(tags.get("og:description") ?? ""),
    // A tweet with no picture comes with its author's, which says nothing
    // about it at a card's size.
    imageUrl:
      image?.startsWith("https://") === true &&
      !image.includes("/profile_images/")
        ? image
        : undefined,
    siteName: "X",
    title,
    url: `https://x.com/${handle}/status/${id}`,
  };
}

/** Its line breaks stay, but not its blank lines, which a card can't spare. */
function tweetText(text: string) {
  const words = text
    .split(/\s*\n\s*/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0)
    .join("\n");
  return words.length === 0 ? undefined : words;
}

/** The shortened links in a tweet's text, which don't say where they go. */
export function shortLinks(text: string) {
  return [...new Set(text.match(/https:\/\/t\.co\/\w+/g))];
}

/** How much of a link's path X shows before cutting it short. */
const MAX_SHOWN_PATH_LENGTH = 15;

/** A link the way X shows it: "youtube.com/live/thfYPsRqx…". */
export function shownTweetLink(link: string) {
  const url = new URL(link);
  const path = url.pathname + url.search;
  const host = url.hostname.replace(/^www\./, "");
  if (path === "/") return host;
  return path.length <= MAX_SHOWN_PATH_LENGTH
    ? host + path
    : `${host}${path.slice(0, MAX_SHOWN_PATH_LENGTH)}…`;
}

function isReddit(url: string) {
  const host = new URL(url).hostname.toLowerCase();
  return host === "reddit.com" || host.endsWith(".reddit.com");
}

/**
 * Reddit's titles read "From the soccer community on Reddit: <post>", often
 * with a zero-width space after the colon.
 */
const REDDIT_TITLE = /^From the (\S+) community on Reddit:[\s\u200B]*(.+)$/su;
/** The description Reddit gives every post. */
const REDDIT_FILLER = /^Explore this post and more from the \S+ community$/u;

/** A Reddit card shows the post, from r/soccer, without the filler. */
export function tidyReddit(preview: LinkPreview): LinkPreview {
  if (!isReddit(preview.url)) return preview;
  const [, community, post] = REDDIT_TITLE.exec(preview.title ?? "") ?? [];
  const tidy = { ...preview };
  if (community !== undefined && post !== undefined) {
    tidy.siteName = `r/${community}`;
    tidy.title = post;
  }
  if (REDDIT_FILLER.test(preview.description ?? "")) {
    tidy.description = undefined;
  }
  return tidy;
}

export function decodeEntities(value: string) {
  return value
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number(code)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
