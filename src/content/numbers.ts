/**
 * Numbers and prices for the "type the number" exercise (engine kind `number`).
 * Only number words the course teaches (vocab, pos 'num') and only the price forms it teaches:
 *   1 → en evro · 2 → dva evra (dual) · 5 and up → … evrov ("many").
 * 3 and 4 take "evre" in Slovenian, which the course doesn't teach yet, so they never become prices.
 * No cents: "… evrov in … centov" isn't taught either.
 */
import { VOCAB_BY_ID } from './vocab.ts';

/** The generated price phrases and the extra digit answers (en, dve) are not checked by a native speaker yet (see REVIEW.md). */
export const verified = false;

/** Number word id → its value. Every vocab word with pos 'num' is here except 'dve' (the feminine/neuter two). */
export const NUMBER_VALUES: Record<string, number> = {
  ena: 1,
  dva: 2,
  tri: 3,
  stiri: 4,
  pet: 5,
  sest: 6,
  sedem: 7,
  osem: 8,
  devet: 9,
  deset: 10,
  enajst: 11,
  dvanajst: 12,
  petnajst: 15,
  dvajset: 20,
  trideset: 30,
  petdeset: 50,
  sto: 100,
};

/** Other correct ways to write a bare number: "en" is one before a masculine noun, "dve" is two before f/n nouns. */
const DIGIT_ALTS: Record<number, string[]> = { 1: ['en', 'eno'], 2: ['dve'] };

export interface NumberItem {
  /** what the learner sees: "7" or "5 €" */
  display: string;
  value: number;
  price: boolean;
  /** accepted Slovenian answers, canonical first */
  accepted: string[];
  /** English, for the footer */
  en: string;
  /** word ids practised (SRS) */
  words: string[];
}

export const numberWordId = (n: number): string | undefined => Object.keys(NUMBER_VALUES).find((id) => NUMBER_VALUES[id] === n);

/** Can n be said as a price with the forms the course teaches? */
export const isPriceable = (n: number) => !!numberWordId(n) && (n === 1 || n === 2 || n >= 5);

/** "Write 7 in Slovenian" → sedem. */
export function digitItem(n: number): NumberItem | null {
  const id = numberWordId(n);
  const w = id ? VOCAB_BY_ID[id] : undefined;
  if (!id || !w) return null;
  return { display: String(n), value: n, price: false, accepted: [w.sl, ...(w.slAlts ?? []), ...(DIGIT_ALTS[n] ?? [])], en: w.en, words: [id] };
}

/** The Slovenian price phrase for n euros (en evro / dva evra / pet evrov), or null when not taught. */
export function priceText(n: number): string | null {
  const id = numberWordId(n);
  const w = id ? VOCAB_BY_ID[id] : undefined;
  if (!w || !isPriceable(n)) return null;
  if (n === 1) return 'en evro';
  if (n === 2) return 'dva evra';
  return `${w.sl} evrov`;
}

/** "Write 5 € in Slovenian" → pet evrov. */
export function priceItem(n: number): NumberItem | null {
  const sl = priceText(n);
  const id = numberWordId(n);
  if (!sl || !id) return null;
  const en = n === 1 ? 'one euro' : `${VOCAB_BY_ID[id].en} euros`;
  return { display: `${n} €`, value: n, price: true, accepted: [sl], en, words: [id, 'evro'] };
}

/** Every price phrase the exercise can ask for (rendered to audio by scripts/gen-audio.ts, listed in REVIEW.md). */
export function allPricePhrases(): string[] {
  return Object.values(NUMBER_VALUES)
    .map(priceText)
    .filter((t): t is string => !!t);
}
