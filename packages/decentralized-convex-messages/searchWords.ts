// How a search's words match a message's: each word of the search must
// start a word of the message, ignoring case. A message is found through
// the start of one of its words (`wordStarts`, kept in `messageWords`),
// then checked for the rest (`saysAll`).

/** The most words a search uses; the rest are ignored. */
export const MAX_SEARCH_WORDS = 16;
/**
 * The longest start of a word that's kept: a longer search word is looked
 * up by its first this many letters, then checked whole.
 */
export const MAX_WORD_START = 20;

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

/**
 * What a message is found by: the start of each of its words, from two
 * letters up to `MAX_WORD_START`, and each one-letter word. A one-letter
 * search word is looked up only as a whole word; searched beside a longer
 * word, it's checked as a start like any other.
 */
export function wordStarts(body: string) {
  const starts = new Set<string>();
  for (const word of new Set(wordsOf(body))) {
    const letters = Array.from(word);
    if (letters.length === 1) starts.add(word);
    const longest = Math.min(letters.length, MAX_WORD_START);
    for (let length = 2; length <= longest; length += 1) {
      starts.add(letters.slice(0, length).join(""));
    }
  }
  return starts;
}

/**
 * The word start a search looks messages up by: that of its longest
 * word, which the fewest messages have.
 */
export function lookupWord(words: readonly string[]) {
  let longest = "";
  for (const word of words) {
    if (Array.from(word).length > Array.from(longest).length) longest = word;
  }
  return Array.from(longest).slice(0, MAX_WORD_START).join("");
}
