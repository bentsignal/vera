/** Case-insensitive words separated by a single space, including at
 * the edges. A prefix lookup is a substring check at a word boundary. */
export function searchTerms(body: string) {
  const words = body.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  return words === null ? "" : " " + words.join(" ") + " ";
}

/** A lone letter matches a whole word. */
export function searchWords(text: string) {
  const words = [...new Set(searchTerms(text).split(" ").filter(Boolean))];
  const single = words.every((word) => Array.from(word).length === 1);
  return words.map((word) => " " + word + (single ? " " : ""));
}

export function saysAll(terms: string, words: readonly string[]) {
  return words.every((word) => terms.includes(word));
}
