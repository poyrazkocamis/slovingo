/**
 * Word rush: a timed match-pairs game in Practice (feature 5).
 * Pure logic only (word choice, the board, timer and scoring) so it's easy to test; the screen is src/screens/WordRush.tsx.
 */
import type { Word } from '../content/types';
import { isDue, strength, type SrsCard } from './srs';
import { normalize } from './answer';

/** Three rounds, each shorter and with a higher target. Matches after the target still count for the score. */
export const RUSH_ROUNDS = [
  { seconds: 90, target: 12, xp: 5 },
  { seconds: 75, target: 14, xp: 10 },
  { seconds: 60, target: 15, xp: 15 },
] as const;

export const RUSH_ROWS = 5;
export const RUSH_MISS_MS = 2000;
/** Learned words needed before Word rush unlocks. */
export const RUSH_MIN_WORDS = 10;

export interface RushWord {
  id: string;
  sl: string;
  en: string;
  enAlts?: string[];
}

/** Words that fit on a small card: at most 3 words and 20 letters per side. */
export function fitsCard(w: Pick<Word, 'sl' | 'en'>): boolean {
  const short = (t: string) => t.length <= 20 && t.trim().split(/\s+/).length <= 3;
  return short(w.sl) && short(w.en);
}

/** Learned words (SRS cards) that can go on the board. */
export function rushPool(srs: Record<string, SrsCard>, vocab: Record<string, Word>): RushWord[] {
  return Object.keys(srs)
    .map((id) => vocab[id])
    .filter((w): w is Word => !!w && fitsCard(w))
    .map((w) => ({ id: w.id, sl: w.sl, en: w.en, enAlts: w.enAlts }));
}

/** Due and weak words get picked more: weight 1 (strong) up to 7 (due and forgotten). Unknown cards count as weak. */
export function rushWeight(card: SrsCard | undefined, now: Date): number {
  if (!card) return 4;
  return 1 + (isDue(card, now) ? 3 : 0) + 3 * (1 - strength(card, now));
}

/** Weighted random order without replacement (Efraimidis–Spirakis): heavier words tend to come first. */
export function weightedOrder(ids: string[], srs: Record<string, SrsCard>, now: Date, rng: () => number = Math.random): string[] {
  return ids
    .map((id) => ({ id, key: Math.pow(Math.max(rng(), 1e-9), 1 / rushWeight(srs[id], now)) }))
    .sort((a, b) => b.key - a.key)
    .map((x) => x.id);
}

/* ───────────── the board ───────────── */

export interface Board {
  /** Slovenian column, top to bottom (word ids; null = empty slot, only when the pool is tiny). */
  left: (string | null)[];
  /** English column, in its own order. */
  right: (string | null)[];
  /** Words still to come this round, in order. */
  queue: string[];
  /** Words matched this round, oldest first (recycled only when the queue runs dry). */
  history: string[];
}

const enKeys = (w: RushWord) => [w.en, ...(w.enAlts ?? [])].map((t) => normalize(t));

/** Two words can't share the board if either side could be confused (moj/moja "my", živjo/zdravo "hi"). */
export function conflicts(a: RushWord, b: RushWord): boolean {
  if (normalize(a.sl) === normalize(b.sl)) return true;
  const ka = enKeys(a);
  return enKeys(b).some((k) => ka.includes(k));
}

function onBoard(b: Board): string[] {
  return b.left.filter((x): x is string => !!x);
}

/** Next word that can join the board: first in the queue that doesn't clash with a word on it. Refills the queue from history when dry. */
function draw(b: Board, words: Record<string, RushWord>): { id: string | null; board: Board } {
  let board = b;
  const present = onBoard(board);
  if (!board.queue.length) {
    // pool used up: bring back matched words, oldest first (never one still on the board)
    const recycled = board.history.filter((id) => !present.includes(id));
    board = { ...board, queue: recycled, history: [] };
  }
  const i = board.queue.findIndex((id) => !present.includes(id) && !present.some((p) => conflicts(words[p], words[id])));
  if (i < 0) return { id: null, board };
  const id = board.queue[i];
  return { id, board: { ...board, queue: [...board.queue.slice(0, i), ...board.queue.slice(i + 1)] } };
}

function shuffle<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A fresh, full board from an ordered word list (usually `weightedOrder`). */
export function newBoard(order: string[], words: Record<string, RushWord>, rng: () => number = Math.random, rows = RUSH_ROWS): Board {
  let board: Board = { left: [], right: [], queue: order.filter((id) => words[id]), history: [] };
  const picked: string[] = [];
  for (let r = 0; r < rows; r++) {
    const d = draw({ ...board, left: picked }, words);
    board = { ...d.board, history: [] };
    if (!d.id) break;
    picked.push(d.id);
  }
  const left: (string | null)[] = [...picked];
  while (left.length < rows) left.push(null);
  // the English column is shuffled separately; avoid it being identical to the left order
  let right = shuffle(left, rng);
  if (picked.length > 1 && right.every((id, i) => id === left[i])) right = [...right.slice(1), right[0]];
  return { left, right, queue: board.queue, history: [] };
}

/** A pair was matched: both its slots are freed and the next word slides into them. */
export function matchPair(b: Board, id: string, words: Record<string, RushWord>): Board {
  const li = b.left.indexOf(id);
  const ri = b.right.indexOf(id);
  if (li < 0 || ri < 0) return b;
  const left = [...b.left];
  const right = [...b.right];
  left[li] = null;
  right[ri] = null;
  const d = draw({ ...b, left, right, history: [...b.history, id] }, words);
  if (d.id) {
    left[li] = d.id;
    right[ri] = d.id;
  }
  return { ...d.board, left, right };
}

/* ───────────── a round: timer, combo, score ───────────── */

export interface RoundState {
  round: number; // 0-based index into RUSH_ROUNDS
  elapsedMs: number;
  penaltyMs: number;
  matches: number;
  misses: number;
  combo: number;
  bestCombo: number;
}

export const startRound = (round: number): RoundState => ({ round, elapsedMs: 0, penaltyMs: 0, matches: 0, misses: 0, combo: 0, bestCombo: 0 });

export const roundMs = (round: number) => RUSH_ROUNDS[round].seconds * 1000;

/** Time left, never below zero. Misses eat into it. */
export function timeLeftMs(r: RoundState): number {
  return Math.max(0, roundMs(r.round) - r.elapsedMs - r.penaltyMs);
}

/** Whole seconds shown under the ring (rounded up, so "1" shows until the very end). */
export const secondsShown = (r: RoundState) => Math.ceil(timeLeftMs(r) / 1000);

/** Advance the clock. Big gaps (tab hidden, phone locked) are capped so time isn't lost while away. */
export function tick(r: RoundState, dtMs: number): RoundState {
  return { ...r, elapsedMs: r.elapsedMs + Math.max(0, Math.min(dtMs, 250)) };
}

export function onMatch(r: RoundState): RoundState {
  const combo = r.combo + 1;
  return { ...r, matches: r.matches + 1, combo, bestCombo: Math.max(r.bestCombo, combo) };
}

export function onMiss(r: RoundState): RoundState {
  return { ...r, misses: r.misses + 1, combo: 0, penaltyMs: r.penaltyMs + RUSH_MISS_MS };
}

export const isOver = (r: RoundState) => timeLeftMs(r) <= 0;
export const isCleared = (r: RoundState) => r.matches >= RUSH_ROUNDS[r.round].target;

/** Outcome once time runs out: cleared rounds move on, a miss of the target ends the game. */
export function roundOutcome(r: RoundState): 'playing' | 'cleared' | 'failed' {
  if (!isOver(r)) return 'playing';
  return isCleared(r) ? 'cleared' : 'failed';
}

/* ───────────── the game ───────────── */

export interface RushResult {
  roundsCleared: number;
  matches: number;
  bestCombo: number;
  misses: number;
}

export interface RushBest {
  rounds: number;
  matches: number;
  combo: number;
}

/** XP for the rounds cleared: 5 + 10 + 15. */
export function rushXp(roundsCleared: number): number {
  return RUSH_ROUNDS.slice(0, Math.max(0, roundsCleared)).reduce((sum, r) => sum + r.xp, 0);
}

/** Sum up finished rounds. */
export function summarize(rounds: RoundState[]): RushResult {
  return {
    roundsCleared: rounds.filter((r) => isCleared(r)).length,
    matches: rounds.reduce((n, r) => n + r.matches, 0),
    bestCombo: rounds.reduce((n, r) => Math.max(n, r.bestCombo), 0),
    misses: rounds.reduce((n, r) => n + r.misses, 0),
  };
}

/** A better game = more rounds cleared, then more matches. The first game with any match is a best. */
export function isNewBest(prev: RushBest | undefined, res: RushResult): boolean {
  if (res.matches <= 0) return false;
  if (!prev) return true;
  return res.roundsCleared > prev.rounds || (res.roundsCleared === prev.rounds && res.matches > prev.matches);
}

export function mergeBest(prev: RushBest | undefined, res: RushResult): RushBest {
  const better = isNewBest(prev, res);
  return {
    rounds: better ? res.roundsCleared : (prev?.rounds ?? 0),
    matches: better ? res.matches : (prev?.matches ?? 0),
    combo: Math.max(prev?.combo ?? 0, res.bestCombo),
  };
}
