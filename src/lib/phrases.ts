import { SENTENCES } from '../content/sentences';
import { VOCAB } from '../content/vocab';
import { SITUATIONS } from '../content/phrasebook';
import { normalize, stripDiacritics } from './answer';

export interface Phrase {
  id: string;
  sl: string;
  en: string;
  kind: 'sentence' | 'word';
}

const plain = (t: string) => stripDiacritics(normalize(t));

const INDEX = [
  ...VOCAB.map((w) => ({ phrase: { id: `w:${w.id}`, sl: w.sl, en: w.en, kind: 'word' } as Phrase, sl: plain(w.sl), en: [w.en, ...(w.enAlts ?? [])].map(plain) })),
  ...SENTENCES.map((x) => ({ phrase: { id: x.id, sl: x.sl, en: x.en, kind: 'sentence' } as Phrase, sl: plain(x.sl), en: [x.en, ...(x.enAlts ?? [])].map(plain) })),
];
/** How many words and sentences the search covers. */
export const PHRASE_COUNT = INDEX.length;

/** Sentences filed under a situation come first among equals: those are the ones worth saying. */
const FILED = new Set(SITUATIONS.flatMap((x) => [...x.say, ...(x.hear ?? [])]));

/**
 * Searches every word and sentence of the course, in either language; accents don't matter. Best first: an exact match,
 * then a match at the start, then at the start of a word. Several words must all be there.
 */
export function searchPhrases(query: string, limit = 24): Phrase[] {
  const q = plain(query);
  if (!q) return [];
  const parts = q.split(' ');
  const score = (t: string) => {
    if (t === q) return 0;
    if (t.startsWith(q)) return 1;
    const words = t.split(' ');
    return parts.every((p) => words.some((w) => w.startsWith(p))) ? 2 : 9;
  };
  return INDEX.map((x, i) => ({ x, i, s: Math.min(score(x.sl), ...x.en.map(score)) * 2 + (x.phrase.kind === 'sentence' && !FILED.has(x.phrase.id) ? 1 : 0) }))
    .filter((r) => r.s < 18)
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .slice(0, limit)
    .map((r) => r.x.phrase);
}
