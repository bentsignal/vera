/** One piece of a snippet, marked when it's part of a searched word. */
export interface SnippetPart {
  /** Where the part starts in the snippet's text, unique within it. */
  readonly at: number;
  readonly match: boolean;
  readonly text: string;
}

/** Characters shown before the first match when the text is cut. */
const LEAD = 24;

function wordsOf(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** A search's words as the PDS matches them: lowercased, letters and digits. */
export function searchWordsOf(query: string) {
  return [...new Set(wordsOf(query))];
}

interface Mark {
  readonly end: number;
  readonly start: number;
}

/** Where each searched word starts one of the text's words. */
function marksIn(text: string, words: readonly string[]) {
  const marks = new Array<Mark>();
  for (const found of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    const lower = found[0].toLowerCase();
    const longest = Math.max(
      0,
      ...words
        .filter((each) => lower.startsWith(each))
        .map((each) => each.length),
    );
    if (longest > 0)
      marks.push({ end: found.index + longest, start: found.index });
  }
  return marks;
}

/** Where the snippet starts: at a word a little before the first match. */
function startOf(text: string, first: number) {
  if (first <= LEAD) return 0;
  const space = text.indexOf(" ", first - LEAD);
  return space === -1 || space >= first ? first : space + 1;
}

/**
 * A message's text on one line, cut so its first match shows near the
 * start, in parts with each searched word's matching start marked. The
 * PDS matches a word when it starts one of the message's words, ignoring
 * case, so that's what's marked.
 */
export function snippetOf(body: string, words: readonly string[]) {
  const text = body.replace(/\s+/g, " ").trim();
  const marks = marksIn(text, words);
  const from = startOf(text, marks[0]?.start ?? 0);
  const parts = new Array<SnippetPart>();
  if (from > 0) parts.push({ at: -1, match: false, text: "…" });
  let at = from;
  for (const { end, start } of marks) {
    if (start > at)
      parts.push({ at, match: false, text: text.slice(at, start) });
    parts.push({ at: start, match: true, text: text.slice(start, end) });
    at = end;
  }
  if (at < text.length) parts.push({ at, match: false, text: text.slice(at) });
  return parts;
}
