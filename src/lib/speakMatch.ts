/**
 * Lenient matching for "say it out loud" exercises.
 * Speech recognisers mangle diacritics, punctuation and short words, so we compare word by word:
 * - case, punctuation and č/š/ž are ignored
 * - a word counts if it is within a small edit distance (1 for 4+ letters, 2 for 8+ letters)
 * - the learner passes when at least 75% of the target words are heard, in order
 *   (one-word targets must match that word)
 * The best of all recogniser alternatives and all accepted answers wins.
 */
import { editDistance, normalize, stripDiacritics } from './answer';

export interface SpeakResult {
  ok: boolean;
  /** 0..1 share of target words heard */
  score: number;
  /** what the recogniser heard (best alternative), for feedback */
  heard: string;
  /** per target word: was it heard? (for highlighting) */
  words: { text: string; ok: boolean }[];
}

const simplify = (s: string) => stripDiacritics(normalize(s));

function wordsClose(a: string, b: string): boolean {
  if (a === b) return true;
  const tol = b.length >= 8 ? 2 : b.length >= 4 ? 1 : 0;
  return tol > 0 && editDistance(a, b) <= tol;
}

/** Longest in-order alignment of target words against heard words (LCS with fuzzy equality). */
function align(target: string[], heard: string[]): boolean[] {
  const n = target.length;
  const m = heard.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) dp[i][j] = wordsClose(heard[j], target[i]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const hit = new Array(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (wordsClose(heard[j], target[i]) && dp[i][j] === dp[i + 1][j + 1] + 1) {
      hit[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return hit;
}

export function matchSpoken(transcripts: string[], accepted: string[]): SpeakResult {
  const target0 = accepted[0] ?? '';
  let best: SpeakResult = { ok: false, score: 0, heard: transcripts[0] ?? '', words: target0.split(/\s+/).filter(Boolean).map((text) => ({ text, ok: false })) };
  for (const t of transcripts) {
    const heard = simplify(t).split(' ').filter(Boolean);
    for (const acc of accepted) {
      const display = acc.split(/\s+/).filter(Boolean);
      const target = simplify(acc).split(' ').filter(Boolean);
      if (!target.length) continue;
      const hit = align(target, heard);
      const got = hit.filter(Boolean).length;
      const score = got / target.length;
      const ok = target.length === 1 ? got === 1 : score >= 0.75;
      if (score > best.score || (ok && !best.ok)) {
        // map hits back onto the displayed words (same tokenisation except punctuation-only tokens)
        const disp = display.filter((w) => simplify(w) !== '');
        best = { ok, score, heard: t, words: disp.map((text, i) => ({ text, ok: !!hit[i] })) };
      }
    }
  }
  return best;
}
