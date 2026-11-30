import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';

/** Serialised FSRS card (dates as ISO strings so it survives JSON persistence). */
export interface SrsCard {
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps: number;
  state: number;
  last_review?: string;
}

const scheduler = fsrs({ enable_fuzz: false });

function toCard(c: SrsCard): Card {
  return {
    ...c,
    due: new Date(c.due),
    last_review: c.last_review ? new Date(c.last_review) : undefined,
  } as unknown as Card;
}

function fromCard(c: Card): SrsCard {
  const anyC = c as unknown as Record<string, unknown>;
  return {
    due: (c.due as Date).toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    reps: c.reps,
    lapses: c.lapses,
    learning_steps: (anyC.learning_steps as number) ?? 0,
    state: c.state as number,
    last_review: c.last_review ? (c.last_review as Date).toISOString() : undefined,
  };
}

export function newCard(now: Date): SrsCard {
  return fromCard(createEmptyCard(now));
}

/** Grade a review. correct+first try = Good, correct after hint/typo = Hard, wrong = Again. */
export function review(card: SrsCard, outcome: 'again' | 'hard' | 'good' | 'easy', now: Date): SrsCard {
  const grade: Grade = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good, easy: Rating.Easy }[outcome] as Grade;
  return fromCard(scheduler.next(toCard(card), now, grade).card);
}

export function isDue(card: SrsCard, now: Date): boolean {
  return new Date(card.due).getTime() <= now.getTime();
}

/** Word ids that are due, most overdue first. */
export function dueWords(cards: Record<string, SrsCard>, now: Date): string[] {
  return Object.entries(cards)
    .filter(([, c]) => isDue(c, now))
    .sort((a, b) => new Date(a[1].due).getTime() - new Date(b[1].due).getTime())
    .map(([id]) => id);
}

/** For practice when nothing is due: weakest words (lowest stability) first. */
export function weakestWords(cards: Record<string, SrsCard>, n: number): string[] {
  return Object.entries(cards)
    .sort((a, b) => a[1].stability - b[1].stability)
    .slice(0, n)
    .map(([id]) => id);
}

/** 0..1 "memory strength" for UI meters. */
export function strength(card: SrsCard, now: Date): number {
  if (card.reps === 0) return 0;
  const days = (now.getTime() - new Date(card.last_review ?? card.due).getTime()) / 86_400_000;
  const r = Math.pow(1 + days / (9 * Math.max(card.stability, 0.1)), -1);
  return Math.max(0, Math.min(1, r));
}

/** A grammar concept for the weak-spot practice: a tip and the words its lessons teach. */
export interface Concept {
  tipId: string;
  words: string[];
}

/** A concept needs this many learned words before it can be called a weak spot (fewer says nothing). */
export const WEAK_MIN_WORDS = 4;

/**
 * The weakest grammar concept: the one whose learned words have the lowest average memory strength.
 * Words without a card don't count; ties go to the lower average stability, then to course order.
 */
export function weakestConcept(
  cards: Record<string, SrsCard>,
  concepts: Concept[],
  now: Date,
  minWords = WEAK_MIN_WORDS,
): { tipId: string; words: string[]; strength: number } | null {
  let best: { tipId: string; words: string[]; strength: number; stability: number } | null = null;
  for (const c of concepts) {
    const learned = c.words.filter((id) => cards[id]);
    if (learned.length < minWords) continue;
    const str = learned.reduce((sum, id) => sum + strength(cards[id], now), 0) / learned.length;
    const stab = learned.reduce((sum, id) => sum + cards[id].stability, 0) / learned.length;
    const eps = 1e-9;
    if (!best || str < best.strength - eps || (Math.abs(str - best.strength) <= eps && stab < best.stability - eps)) {
      best = { tipId: c.tipId, words: learned, strength: str, stability: stab };
    }
  }
  if (!best) return null;
  // weakest words first, so a session built from them starts where it hurts
  const words = [...best.words].sort((a, b) => strength(cards[a], now) - strength(cards[b], now));
  return { tipId: best.tipId, words, strength: best.strength };
}
