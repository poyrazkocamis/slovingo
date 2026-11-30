/**
 * Answer checking for typed / tile answers.
 * - case and punctuation are ignored
 * - missing diacritics (č š ž ć đ) are accepted with a gentle "watch the accents" note
 * - any listed alternative is accepted
 * - a single small typo (edit distance 1 on answers ≥ 6 chars) is accepted with a "typo" note
 */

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

export function checkAnswer(input: string, accepted: string[]): CheckResult {
  const given = normalize(input);
  const expected = accepted[0];
  if (!given) return { ok: false, expected };
  const norm = accepted.map(normalize);
  if (norm.includes(given)) return { ok: true, exact: true };
  // Accent-insensitive match: only counts if the user omitted accents (not used wrong ones)
  const givenPlain = stripDiacritics(given);
  for (let i = 0; i < norm.length; i++) {
    if (stripDiacritics(norm[i]) === givenPlain) return { ok: true, exact: false, note: 'accents', expected: accepted[i] };
  }
  for (let i = 0; i < norm.length; i++) {
    const target = stripDiacritics(norm[i]);
    if (target.length >= 6 && editDistance(target, givenPlain) === 1) return { ok: true, exact: false, note: 'typo', expected: accepted[i] };
  }
  return { ok: false, expected };
}

/** Tile answers: compare the ordered word list against accepted sentences. */
export function checkTiles(words: string[], accepted: string[]): CheckResult {
  return checkAnswer(words.join(' '), accepted);
}
