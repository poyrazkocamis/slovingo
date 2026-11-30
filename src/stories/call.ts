/**
 * Phone call rules (pure, so they're tested without a browser).
 * A call walks its beats in order; a reply beat waits for a tap. An off reply makes the caller confused
 * ("Kaj?") and the same reply stays open with that option set aside; the fitting reply moves on.
 */
import { CONFUSED, type Call, type CallBeat } from '../content/calls';

export interface CallState {
  /** Index of the current beat (=== beats.length when the call is over). */
  idx: number;
  /** Off options already tried, per reply beat index. */
  tried: Record<number, string[]>;
  mistakes: number;
}

export const startCall = (): CallState => ({ idx: 0, tried: {}, mistakes: 0 });

export const replyCount = (c: Call) => c.beats.filter((b) => b.t === 'reply').length;
export const isOver = (c: Call, st: CallState) => st.idx >= c.beats.length;

/** Moves past a caller line (a reply beat only moves on through `answer`). */
export function advance(c: Call, st: CallState): CallState {
  const b = c.beats[st.idx];
  if (!b || b.t !== 'line') return st;
  return { ...st, idx: st.idx + 1 };
}

export type Answer =
  | { ok: true; state: CallState }
  /** `react` is what the caller says back. */
  | { ok: false; state: CallState; react: { sl: string; en: string } };

/** Taps a reply option on the current reply beat. */
export function answer(c: Call, st: CallState, option: string): Answer {
  const b = c.beats[st.idx];
  if (!b || b.t !== 'reply') return { ok: true, state: st };
  if (option === b.options[0]) return { ok: true, state: { ...st, idx: st.idx + 1 } };
  const before = st.tried[st.idx] ?? [];
  const tried = before.includes(option) ? before : [...before, option];
  return {
    ok: false,
    state: { ...st, tried: { ...st.tried, [st.idx]: tried }, mistakes: st.mistakes + 1 },
    react: confusedLine(before.length),
  };
}

/** The caller's confused reaction to the n-th off reply (0-based) on one beat. */
export const confusedLine = (n: number) => CONFUSED[Math.min(n, CONFUSED.length - 1)];

/** Accuracy like the radio: replies / (replies + mistakes). */
export const callAccuracy = (c: Call, mistakes: number) => {
  const n = replyCount(c);
  return n / (n + Math.max(0, mistakes));
};

/** Reply options in a stable shuffled order (the fitting one isn't always first). */
export function replyOrder(b: Extract<CallBeat, { t: 'reply' }>, seed: number): string[] {
  const out = [...b.options];
  let h = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A small stable hash for seeds. */
export const hashSeed = (s: string) => [...s].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7);

/**
 * Rough length of a call in seconds, for the content check: each spoken line ~0.075 s per character plus
 * a 1 s pause, and each reply ~4 s to read and tap before its line is spoken.
 */
export function estimateSeconds(c: Call): number {
  const speak = (t: string) => 0.9 + t.length * 0.075 + 1;
  return c.beats.reduce((sum, b) => sum + (b.t === 'line' ? speak(b.sl) : 4 + speak(b.options[0])), 0);
}

/** "1:07" */
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
