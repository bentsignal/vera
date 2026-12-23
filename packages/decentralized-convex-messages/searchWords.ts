// How a search's words match a message's: each word of the search must
// start a word of the message, ignoring case. Convex's search index
// matches messages with any of the words (and the last as a prefix), so
// its candidates are narrowed to those that have them all.

/** Convex searches at most this many words (see Convex's search limits). */
export const MAX_SEARCH_WORDS = 16;

function wordsOf(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** A search's distinct words, lowercased, at most `MAX_SEARCH_WORDS`. */
export function searchWords(text: string) {
  return [...new Set(wordsOf(text))].slice(0, MAX_SEARCH_WORDS);
}

/** Whether each of `words` starts a word of `body`. */
export function saysAll(body: string, words: readonly string[]) {
  const said = wordsOf(body);
  return words.every((word) => said.some((each) => each.startsWith(word)));
}
