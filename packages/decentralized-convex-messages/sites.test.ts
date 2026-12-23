import assert from "node:assert/strict";
import test from "node:test";

import {
  shortLinks,
  shownTweetLink,
  tidyReddit,
  tweetId,
  tweetPreview,
} from "./sites.ts";

void test("tweetId reads x.com and twitter.com status links", () => {
  assert.equal(
    tweetId("https://x.com/NASA/status/2039473910987534599"),
    "2039473910987534599",
  );
  assert.equal(tweetId("https://twitter.com/jack/status/20?s=20&t=abc"), "20");
  assert.equal(
    tweetId("https://mobile.twitter.com/jack/status/20/photo/1"),
    "20",
  );
  assert.equal(tweetId("https://www.x.com/i/web/status/20"), "20");
  assert.equal(tweetId("https://x.com/i/status/20"), "20");
  assert.equal(tweetId("https://x.com/NASA"), undefined);
  assert.equal(tweetId("https://notx.com/a/status/20"), undefined);
  assert.equal(tweetId("not a url"), undefined);
});

/** The tags x.com's page for a tweet has. */
function tweetTags(tags: Record<string, string>) {
  return new Map(
    Object.entries(tags).map(([name, content]) => [`og:${name}`, content]),
  );
}

void test("tweetPreview shows a tweet's author, text, and picture", () => {
  assert.deepEqual(
    tweetPreview(
      tweetTags({
        description: "Rocket & hangar 🚀",
        image: "https://jf.x.com/images/media-preview/2105025233229156630",
        title: "Spaceflight Now (@SpaceflightNow)\n190 likes · 3 replies",
      }),
      "2105025233229156630",
    ),
    {
      description: "Rocket & hangar 🚀",
      imageUrl: "https://jf.x.com/images/media-preview/2105025233229156630",
      siteName: "X",
      title: "Spaceflight Now (@SpaceflightNow)",
      url: "https://x.com/SpaceflightNow/status/2105025233229156630",
    },
  );
});

void test("tweetPreview reads the title other agents get", () => {
  const preview = tweetPreview(tweetTags({ title: "A (b) (@a_1) on X" }), "1");
  assert.equal(preview?.title, "A (b) (@a_1)");
  assert.equal(preview.url, "https://x.com/a_1/status/1");
  assert.equal(preview.description, undefined);
});

void test("tweetPreview leaves out the author's picture", () => {
  const preview = tweetPreview(
    tweetTags({
      image: "https://pbs.twimg.com/profile_images/1/a_400x400.jpg",
      title: "jack (@jack) on X",
    }),
    "20",
  );
  assert.equal(preview?.imageUrl, undefined);
});

void test("tweetPreview keeps a tweet's line breaks, not its blank lines", () => {
  const preview = tweetPreview(
    tweetTags({
      description: "Headline  \n\n  First  paragraph\nSecond",
      title: "A (@a) on X",
    }),
    "1",
  );
  assert.equal(preview?.description, "Headline\nFirst paragraph\nSecond");
});

void test("tweetPreview has nothing for a missing tweet", () => {
  assert.equal(tweetPreview(tweetTags({}), "1"), null);
  for (const title of ["X", "Post Not Found - X | 404 Error"]) {
    const image = "https://abs.twimg.com/x-web/assets/og/default-og.jpg";
    assert.equal(tweetPreview(tweetTags({ image, title }), "1"), null);
  }
});

void test("shortLinks finds each t.co link once", () => {
  assert.deepEqual(
    shortLinks("a https://t.co/7g b https://t.co/E9. https://t.co/7g"),
    ["https://t.co/7g", "https://t.co/E9"],
  );
  assert.deepEqual(shortLinks("none"), []);
});

void test("shownTweetLink shows a link the way X does", () => {
  assert.equal(
    shownTweetLink("https://www.youtube.com/live/thfYPsRqxmw"),
    "youtube.com/live/thfYPsRqx…",
  );
  assert.equal(shownTweetLink("https://nextjs.org/13-2"), "nextjs.org/13-2");
  assert.equal(shownTweetLink("https://vera.chat/"), "vera.chat");
});

void test("tidyReddit shows the post, from its subreddit", () => {
  assert.deepEqual(
    tidyReddit({
      description: "Explore this post and more from the soccer community",
      imageUrl: "https://share.redd.it/preview/post/1x390rl",
      siteName: "Reddit",
      title: "From the soccer community on Reddit: \u200BA staff member fell",
      url: "https://www.reddit.com/r/soccer/comments/1x390rl/a_staff/",
    }),
    {
      description: undefined,
      imageUrl: "https://share.redd.it/preview/post/1x390rl",
      siteName: "r/soccer",
      title: "A staff member fell",
      url: "https://www.reddit.com/r/soccer/comments/1x390rl/a_staff/",
    },
  );
});

void test("tidyReddit leaves other sites alone", () => {
  const preview = {
    description: "Explore this post and more from the soccer community",
    title: "From the soccer community on Reddit: x",
    url: "https://example.com/",
  };
  assert.equal(tidyReddit(preview), preview);
});
