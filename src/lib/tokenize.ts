const PROPER = new Set(['nika', 'luka', 'gregor', 'marta', 'zlatko', 'maribor', 'maribora', 'ljubljana', 'i', 'english', 'slovenian']);

/** Splits a sentence into word tiles: punctuation dropped, lower-cased except proper nouns. */
export function tokenize(sentence: string): string[] {
  return sentence
    .replace(/[.,!?]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (PROPER.has(w.toLowerCase()) ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase()));
}
