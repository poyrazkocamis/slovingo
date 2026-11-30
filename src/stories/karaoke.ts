/**
 * Karaoke timing: when does each word of a line start and end in its voice clip?
 *
 * The clips carry no word timestamps, but `npm run lipsync` stores a loudness track per clip
 * (src/content/lipsync.json: one char per 40 ms frame, 0 = silent, 1 = half, 2 = loud). From it we take
 * the voiced span (first to last sound) and the pauses inside it, share the span out over the words by
 * length, then snap each word boundary to a nearby pause (commas and full stops are where voices breathe).
 * Without a track, words are spaced evenly (by length) over the clip's duration.
 * Pure functions: tested in karaoke.test.ts.
 */

export const FRAME = 0.04; // seconds per lip-sync frame

export interface WordTime {
  start: number;
  end: number;
}

/** The words of a line, as karaoke counts them: whitespace-separated tokens (punctuation stays on its word). */
export const karaokeWords = (text: string): string[] => text.match(/[^\s]+/g) ?? [];

/** How long a word takes, roughly: its letters (punctuation adds a little breath). */
function weight(word: string): number {
  const letters = word.replace(/[^\p{L}\p{N}]/gu, '').length;
  const pause = /[.,!?;:]$/.test(word) ? 1.5 : 0;
  return Math.max(1, letters) + 1 + pause;
}

/** Spread `words` over [from, to] in proportion to their length. */
export function evenTimings(words: string[], from: number, to: number): WordTime[] {
  const w = words.map(weight);
  const total = w.reduce((a, b) => a + b, 0) || 1;
  const span = Math.max(0, to - from);
  let t = from;
  return w.map((x) => {
    const start = t;
    t += (x / total) * span;
    return { start, end: t };
  });
}

/** Silent runs inside the voiced part of a track: [startSec, endSec] of each pause of at least `minFrames`. */
export function pauses(track: string, minFrames = 3): [number, number][] {
  const first = track.search(/[12]/);
  if (first < 0) return [];
  const last = track.length - 1 - [...track].reverse().join('').search(/[12]/);
  const out: [number, number][] = [];
  let run = -1;
  for (let i = first; i <= last; i++) {
    if (track[i] === '0') {
      if (run < 0) run = i;
    } else if (run >= 0) {
      if (i - run >= minFrames) out.push([run * FRAME, i * FRAME]);
      run = -1;
    }
  }
  return out;
}

/**
 * Word timings for a line, in seconds of the clip at normal speed.
 * `track`: the clip's lip-sync string (if any); `duration`: the clip's length in seconds (if known).
 * Returns [] when neither is known (no audio: nothing to highlight).
 */
export function wordTimings(text: string, track?: string | null, duration?: number | null): WordTime[] {
  const words = karaokeWords(text);
  if (!words.length) return [];
  if (!track || !/[12]/.test(track)) {
    if (!duration || !Number.isFinite(duration) || duration <= 0) return [];
    // no loudness data: leave a little lead-in/out, the rest spread over the words
    return evenTimings(words, Math.min(0.1, duration * 0.05), duration * 0.97);
  }
  const first = track.search(/[12]/);
  const last = track.length - 1 - [...track].reverse().join('').search(/[12]/);
  const from = first * FRAME;
  const to = (last + 1) * FRAME;
  const times = evenTimings(words, from, to);
  // Snap boundaries to pauses: each pause is used once, by the nearest boundary within reach.
  const gaps = pauses(track);
  const reach = Math.max(0.25, (to - from) / words.length);
  for (const [ps, pe] of gaps) {
    const mid = (ps + pe) / 2;
    let best = -1;
    let dist = Infinity;
    for (let i = 0; i < times.length - 1; i++) {
      const d = Math.abs(times[i].end - mid);
      if (d < dist) {
        dist = d;
        best = i;
      }
    }
    if (best < 0 || dist > reach) continue;
    const lo = times[best].start;
    const hi = times[best + 1].end;
    if (ps <= lo || pe >= hi) continue; // would squash a word to nothing
    times[best].end = ps;
    times[best + 1].start = pe;
  }
  return times;
}

/**
 * Which word is being spoken at time `t` (seconds): -1 before the first word starts,
 * `times.length` once the last word has ended. In a pause between two words, the earlier one stays lit.
 */
export function wordAt(times: WordTime[], t: number): number {
  if (!times.length || t < times[0].start) return -1;
  if (t >= times[times.length - 1].end) return times.length;
  for (let i = times.length - 1; i >= 0; i--) if (t >= times[i].start) return i;
  return -1;
}
