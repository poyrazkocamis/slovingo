/**
 * Answer checking for typed / tile answers.
 * - case and punctuation are ignored
 * - missing diacritics (č š ž ć đ) are accepted with a gentle "watch the accents" note
 * - any listed alternative is accepted
 * - a single small typo (edit distance 1 on answers ≥ 6 chars) is accepted with a "typo" note, but not when the
 *   slip turns a word into another real word form (`isWord`): "Eno kava" for "Eno kavo" is a grammar mistake
 * - tiles are always real words, so tile answers get no typo tolerance at all
 */

export interface CheckOpts {
  /** Is this (lower-case, accent-free) token a real word form? A one-letter slip that lands on one is not a typo. */
  isWord?: (token: string) => boolean;
  /** false: no typo tolerance (tile answers). Default true. */
  typos?: boolean;
  /** 'en': compare English by meaning-preserving canonical form (see canonEnglish). */
  lang?: 'sl' | 'en';
}

export type CheckResult =
  | { ok: true; exact: true }
  | { ok: true; exact: false; note: 'accents' | 'typo'; expected: string }
  | { ok: false; expected: string };

const DIACRITICS: Record<string, string> = { č: 'c', š: 's', ž: 'z', ć: 'c', đ: 'd' };

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[’']/g, '')
    .replace(/[.,!?¿¡;:"“”„«»()\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripDiacritics(s: string): string {
  return s.replace(/[čšžćđ]/g, (c) => DIACRITICS[c] ?? c);
}

export function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/** The one-letter slip lands on a real word (kava for kavo, dva for dve, moj for moja)? */
function slipIsRealWord(given: string, target: string, isWord: (t: string) => boolean): boolean {
  const g = given.split(' ');
  const t = target.split(' ');
  if (g.length !== t.length) return false; // a lost or extra space is a typo
  return g.some((w, i) => w !== t[i] && isWord(w));
}

const CONTRACT_IS = /\b(it|that|what|where|how|he|she|there|who|here|this)'s\b/g;
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const EN_WORDS: Record<string, string> = {
  okay: 'ok', colour: 'color', colours: 'colors', centre: 'center', theatre: 'theater', favourite: 'favorite', favourites: 'favorites',
  grey: 'gray', metre: 'meter', metres: 'meters', programme: 'program', mum: 'mom', mummy: 'mommy', neighbour: 'neighbor', neighbours: 'neighbors',
  travelling: 'traveling', cheque: 'check', organise: 'organize', realise: 'realize', apologise: 'apologize', an: 'a',
  ...Object.fromEntries(NUMBERS.map((w, i) => [String(i), w])),
};

/**
 * English answers with the same meaning compare equal: contractions (it's = it is, don't = do not), UK/US spelling,
 * digits, a/an/one before a noun, "this is / that is / it is", and a leading dummy "it" that Slovenian doesn't have
 * ("Stane en evro." = "It costs one euro." = "Costs a euro.").
 */
export function canonEnglish(s: string): string {
  let t = s.toLowerCase().normalize('NFC').replace(/[’`]/g, "'");
  t = t
    .replace(/\bwon't\b/g, 'will not')
    .replace(/\bcan't\b|\bcannot\b/g, 'can not')
    .replace(/n't\b/g, ' not')
    .replace(/'m\b/g, ' am')
    .replace(/'re\b/g, ' are')
    .replace(/'ve\b/g, ' have')
    .replace(/'ll\b/g, ' will')
    .replace(/\b(i|you|he|she|we|they)'d\b/g, '$1 would')
    .replace(/\blet's\b/g, 'let us')
    .replace(CONTRACT_IS, '$1 is');
  let words = normalize(t).split(' ').filter(Boolean).map((w) => EN_WORDS[w] ?? w);
  // "one euro" = "a euro" (but a bare "one" stays a number)
  words = words.map((w, i) => (w === 'one' && i < words.length - 1 && !NUMBERS.includes(words[i + 1]) ? 'a' : w));
  // "This is / That is / It is ..." all translate "To je ..."; a leading dummy "it" is optional
  // ("Costs a euro" is fine; "Is my mum" for "This is my mum" is not)
  if ((words[0] === 'this' || words[0] === 'that') && words[1] === 'is') words = ['it', ...words.slice(1)];
  if (words[0] === 'it' && words.length > 1 && !['is', 'was', 'will'].includes(words[1])) words = words.slice(1);
  return words.join(' ');
}

export function checkAnswer(input: string, accepted: string[], opts: CheckOpts = {}): CheckResult {
  const canon = opts.lang === 'en' ? canonEnglish : normalize;
  const given = canon(input);
  const expected = accepted[0];
  if (!given) return { ok: false, expected };
  const norm = accepted.map(canon);
  if (norm.includes(given)) return { ok: true, exact: true };
  // Accent-insensitive match: only counts if the user omitted accents (not used wrong ones)
  const givenPlain = stripDiacritics(given);
  for (let i = 0; i < norm.length; i++) {
    if (stripDiacritics(norm[i]) === givenPlain) return { ok: true, exact: false, note: 'accents', expected: accepted[i] };
  }
  for (let i = 0; i < norm.length; i++) {
    const target = stripDiacritics(norm[i]);
    if (opts.typos === false) break;
    if (target.length >= 6 && editDistance(target, givenPlain) === 1 && !(opts.isWord && slipIsRealWord(givenPlain, target, opts.isWord))) return { ok: true, exact: false, note: 'typo', expected: accepted[i] };
  }
  return { ok: false, expected };
}

/** The accepted answer nearest to what was written (ties: the first listed), to show after a miss. */
export function closestAnswer(input: string, accepted: string[], lang?: 'sl' | 'en'): string {
  const normalize_ = lang === 'en' ? canonEnglish : normalize;
  const given = stripDiacritics(normalize_(input));
  if (!given || accepted.length < 2) return accepted[0];
  let best = accepted[0];
  let bestD = Infinity;
  for (const a of accepted) {
    const d = editDistance(given, stripDiacritics(normalize_(a)));
    if (d < bestD) [best, bestD] = [a, d];
  }
  return best;
}

/** Tile answers: compare the ordered word list against accepted sentences. */
export function checkTiles(words: string[], accepted: string[], lang?: 'sl' | 'en'): CheckResult {
  return checkAnswer(words.join(' '), accepted, { typos: false, lang });
}
