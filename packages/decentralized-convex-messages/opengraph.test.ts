import assert from "node:assert/strict";
import test from "node:test";
import type { TestContext } from "node:test";

import { fetchPreview, previewFromHtml } from "./opengraph.ts";

const URL = "https://news.example.com/2026/10/12/story";

/** Serves public DNS answers and `pages`, and lists what was requested. */
function serve(context: TestContext, pages: Record<string, () => Response>) {
  const requested: string[] = [];
  context.mock.method(
    globalThis,
    "fetch",
    (input: Parameters<typeof fetch>[0]) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.startsWith("https://cloudflare-dns.com/")) {
        const type = new globalThis.URL(url).searchParams.get("type");
        return Promise.resolve(
          Response.json({
            Answer: type === "A" ? [{ data: "93.184.216.34", type: 1 }] : [],
            Status: 0,
          }),
        );
      }
      requested.push(url);
      return Promise.resolve(
        pages[url]?.() ?? new Response(null, { status: 404 }),
      );
    },
  );
  return requested;
}

function htmlPage(html: string) {
  return new Response(html, { headers: { "content-type": "text/html" } });
}

void test("previewFromHtml reads Open Graph tags, apostrophes and all", () => {
  const html = `<html><head>
    <title>Ignored | Example</title>
    <meta property="og:title" content="Biden's plan, explained" />
    <meta content='The "short" version' property='og:description'>
    <meta property="og:image" content="/img/lead.jpg">
    <meta property="og:site_name" content="Example News">
  </head><body></body></html>`;
  assert.deepEqual(previewFromHtml(html, URL), {
    preview: {
      description: 'The "short" version',
      imageUrl: "https://news.example.com/img/lead.jpg",
      siteName: "Example News",
      title: "Biden's plan, explained",
      url: URL,
    },
    tagged: true,
  });
});

void test("previewFromHtml falls back to other image tags", () => {
  const twitter = previewFromHtml(
    `<meta name="twitter:title" content="A"><meta name="twitter:image:src" content="https://cdn.example.com/a.png">`,
    URL,
  );
  assert.equal(twitter.preview?.imageUrl, "https://cdn.example.com/a.png");
  const linked = previewFromHtml(
    `<meta property="og:title" content="B"><link rel="image_src" href="https://cdn.example.com/b.png">`,
    URL,
  );
  assert.equal(linked.preview?.imageUrl, "https://cdn.example.com/b.png");
});

void test("previewFromHtml marks a page with only a <title> as untagged", () => {
  const result = previewFromHtml("<title>Example News</title>", URL);
  assert.equal(result.tagged, false);
  assert.equal(result.preview?.title, "Example News");
});

void test("previewFromHtml has nothing for a bot wall", () => {
  for (const title of [
    "Just a moment...",
    "Access Denied",
    "Attention Required! | Cloudflare",
    "Log in or sign up to view",
    "Log into Facebook | Facebook",
    "Login • Instagram",
  ]) {
    assert.deepEqual(previewFromHtml(`<title>${title}</title>`, URL), {
      preview: null,
      tagged: false,
    });
  }
});

void test("previewFromHtml drops images not served over https", () => {
  const result = previewFromHtml(
    `<meta property="og:title" content="C"><meta property="og:image" content="http://cdn.example.com/c.png">`,
    URL,
  );
  assert.equal(result.preview?.imageUrl, undefined);
});

void test("a link that redirects into the server's network gets no preview", async (context) => {
  const requested = serve(context, {
    "https://short.example/abc": () =>
      new Response(null, {
        headers: { location: "http://169.254.169.254/latest/meta-data" },
        status: 302,
      }),
  });
  await assert.rejects(fetchPreview("https://short.example/abc"), /Refused/);
  // The redirect itself was never requested.
  assert.deepEqual(requested, ["https://short.example/abc"]);
});

void test("a link on another port gets no preview, and nothing is fetched", async (context) => {
  const fetched = context.mock.method(globalThis, "fetch", () =>
    Promise.resolve(new Response("")),
  );
  assert.equal(await fetchPreview("https://example.com:8080/"), null);
  assert.equal(fetched.mock.callCount(), 0);
});

void test("a tweet's card comes from its page, with its links spelled out", async (context) => {
  const requested = serve(context, {
    "https://t.co/7g": () =>
      new Response(null, {
        headers: { location: "https://youtube.com/live/thfYPsRqxmw" },
        status: 301,
      }),
    "https://x.com/i/status/21": () =>
      htmlPage(`<head><meta property="og:title" content="A &amp; B (@ab)
190 likes · 3 replies"/><meta property="og:description" content="Live:

https://t.co/7g https://t.co/gone"/><meta content="https://jf.x.com/images/media-preview/21" property="og:image"/></head>`),
  });
  assert.deepEqual(
    await fetchPreview("https://twitter.com/ab/status/21?s=46"),
    {
      description: "Live:\nyoutube.com/live/thfYPsRqx… https://t.co/gone",
      imageUrl: "https://jf.x.com/images/media-preview/21",
      siteName: "X",
      title: "A & B (@ab)",
      url: "https://x.com/ab/status/21",
    },
  );
  // Where the link goes is never fetched.
  assert.deepEqual(requested, [
    "https://x.com/i/status/21",
    "https://t.co/7g",
    "https://t.co/gone",
  ]);
});

void test("a long tweet's text is cut with an ellipsis", async (context) => {
  serve(context, {
    "https://x.com/i/status/22": () =>
      htmlPage(
        `<head><meta property="og:title" content="A (@a) on X"/><meta property="og:description" content="${"a".repeat(298)}🚀🚀"/></head>`,
      ),
  });
  const preview = await fetchPreview("https://x.com/a/status/22");
  assert.equal(preview?.description, `${"a".repeat(298)}…`);
});

void test("a deleted tweet gets no preview", async (context) => {
  serve(context, {
    "https://x.com/i/status/23": () =>
      htmlPage(
        `<head><title>X</title><meta property="og:title" content="X"/><meta property="og:image" content="https://abs.twimg.com/og.jpg"/></head>`,
      ),
  });
  assert.equal(await fetchPreview("https://x.com/a/status/23"), null);
});
