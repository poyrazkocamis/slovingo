import { describe, expect, it } from 'vitest';
import {
  conflicts,
  isNewBest,
  matchPair,
  mergeBest,
  newBoard,
  onMatch,
  onMiss,
  roundOutcome,
  rushPool,
  rushWeight,
  rushXp,
  RUSH_MISS_MS,
  RUSH_ROUNDS,
  secondsShown,
  startRound,
  summarize,
  tick,
  timeLeftMs,
  weightedOrder,
  type RushWord,
} from './rush';
import { newCard, review, type SrsCard } from './srs';
import { VOCAB_BY_ID } from '../content/vocab';

/** Small deterministic RNG (mulberry32). */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const now = new Date('2026-11-29T12:00:00Z');
const day = 86_400_000;

function words(n: number): Record<string, RushWord> {
  return Object.fromEntries(Array.from({ length: n }, (_, i) => [`w${i}`, { id: `w${i}`, sl: `sl${i}`, en: `en${i}` }]));
}

/** A card reviewed well long ago (strong, not due) or one that is due and weak. */
function strongCard(): SrsCard {
  let c = newCard(new Date(now.getTime() - 40 * day));
  c = review(c, 'easy', new Date(now.getTime() - 40 * day));
  c = review(c, 'easy', new Date(now.getTime() - 30 * day));
  return { ...c, due: new Date(now.getTime() + 60 * day).toISOString(), last_review: new Date(now.getTime() - day).toISOString(), stability: 200 };
}
function weakDueCard(): SrsCard {
  const c = review(newCard(new Date(now.getTime() - 20 * day)), 'again', new Date(now.getTime() - 20 * day));
  return { ...c, due: new Date(now.getTime() - 10 * day).toISOString(), stability: 0.5 };
}

describe('word selection', () => {
  it('weighs due and weak words above strong ones', () => {
    expect(rushWeight(weakDueCard(), now)).toBeGreaterThan(rushWeight(strongCard(), now) + 3);
    expect(rushWeight(strongCard(), now)).toBeGreaterThanOrEqual(1);
  });

  it('puts weak/due words first more often', () => {
    const srs: Record<string, SrsCard> = {};
    const ids = Array.from({ length: 12 }, (_, i) => `w${i}`);
    ids.forEach((id, i) => (srs[id] = i < 3 ? weakDueCard() : strongCard()));
    const r = rng(7);
    let weakInTop5 = 0;
    const runs = 400;
    for (let k = 0; k < runs; k++) weakInTop5 += weightedOrder(ids, srs, now, r).slice(0, 5).filter((id) => ['w0', 'w1', 'w2'].includes(id)).length;
    // uniform would put 3 * 5/12 = 1.25 weak words in the top 5; weighting should clearly beat that
    expect(weakInTop5 / runs).toBeGreaterThan(2);
  });

  it('keeps every word exactly once in the order', () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const order = weightedOrder(ids, {}, now, rng(1));
    expect([...order].sort()).toEqual(ids);
  });

  it('builds the pool from learned words that fit a card', () => {
    const srs = { zivjo: newCard(now), hvala: newCard(now), nope: newCard(now) };
    const pool = rushPool(srs, VOCAB_BY_ID);
    expect(pool.map((w) => w.id).sort()).toEqual(['hvala', 'zivjo']);
  });

  it('treats shared English meanings as clashes', () => {
    expect(conflicts({ id: 'a', sl: 'moj', en: 'my' }, { id: 'b', sl: 'moja', en: 'my' })).toBe(true);
    expect(conflicts({ id: 'a', sl: 'živjo', en: 'hi', enAlts: ['hello'] }, { id: 'b', sl: 'zdravo', en: 'hello' })).toBe(true);
    expect(conflicts({ id: 'a', sl: 'ja', en: 'yes' }, { id: 'b', sl: 'ne', en: 'no' })).toBe(false);
  });
});

describe('board', () => {
  it('starts full with the same words in both columns', () => {
    const w = words(12);
    const b = newBoard(Object.keys(w), w, rng(3));
    expect(b.left.filter(Boolean)).toHaveLength(5);
    expect([...b.left].sort()).toEqual([...b.right].sort());
    expect(b.queue).toHaveLength(7);
  });

  it('refills the freed slots with the next word', () => {
    const w = words(12);
    const b = newBoard(Object.keys(w), w, rng(3));
    const id = b.left[2]!;
    const ri = b.right.indexOf(id);
    const next = b.queue[0];
    const b2 = matchPair(b, id, w);
    expect(b2.left[2]).toBe(next);
    expect(b2.right[ri]).toBe(next);
    expect(b2.left).not.toContain(id);
    expect(b2.right).not.toContain(id);
    expect(b2.left.filter(Boolean)).toHaveLength(5);
  });

  it('never repeats a word within a round while the pool lasts', () => {
    const w = words(20);
    let b = newBoard(Object.keys(w), w, rng(9));
    const seen = new Set(b.left as string[]);
    for (let k = 0; k < 15; k++) {
      const id = b.left[k % 5]!;
      b = matchPair(b, id, w);
      for (const x of b.left) if (x && !seen.has(x)) seen.add(x);
    }
    // 5 on the first board + 15 refills = all 20 words, each seen once
    expect(seen.size).toBe(20);
    expect(b.left.filter(Boolean)).toHaveLength(5);
  });

  it('recycles the oldest matched words once the pool runs dry, never one already on the board', () => {
    const w = words(6);
    let b = newBoard(Object.keys(w), w, rng(2));
    const first = b.left[0]!;
    b = matchPair(b, first, w); // last unused word comes in
    const second = b.left[1]!;
    b = matchPair(b, second, w); // queue empty → the first matched word returns
    expect(b.left[1]).toBe(first);
    expect(new Set(b.left).size).toBe(5);
  });

  it('keeps clashing words apart', () => {
    const w: Record<string, RushWord> = {
      ...words(5),
      moj: { id: 'moj', sl: 'moj', en: 'my' },
      moja: { id: 'moja', sl: 'moja', en: 'my' },
      ja: { id: 'ja', sl: 'ja', en: 'yes' },
    };
    const order = ['moj', 'moja', 'w0', 'w1', 'w2', 'w3', 'ja', 'w4'];
    const b = newBoard(order, w, rng(4));
    expect(b.left).toContain('moj');
    expect(b.left).not.toContain('moja');
    // after moj is matched, moja may come in
    const b2 = matchPair(b, 'moj', w);
    expect(b2.left).toContain('moja');
  });
});

describe('round timer and scoring', () => {
  it('counts down and caps big gaps', () => {
    let r = startRound(0);
    expect(timeLeftMs(r)).toBe(90_000);
    r = tick(r, 100);
    expect(timeLeftMs(r)).toBe(89_900);
    r = tick(r, 60_000); // phone locked for a minute: only 250 ms counted
    expect(timeLeftMs(r)).toBe(89_650);
    expect(secondsShown(r)).toBe(90);
  });

  it('a miss costs 2 seconds and resets the combo', () => {
    let r = startRound(1);
    r = onMatch(onMatch(r));
    expect(r.combo).toBe(2);
    r = onMiss(r);
    expect(RUSH_MISS_MS).toBe(2000);
    expect(timeLeftMs(r)).toBe(75_000 - 2000);
    expect(r.combo).toBe(0);
    expect(r.bestCombo).toBe(2);
    expect(r.misses).toBe(1);
  });

  it('time never goes below zero', () => {
    let r = startRound(2);
    for (let i = 0; i < 40; i++) r = onMiss(r);
    expect(timeLeftMs(r)).toBe(0);
  });

  it('clears a round on reaching the target when time runs out, fails below it', () => {
    let r = startRound(0);
    for (let i = 0; i < RUSH_ROUNDS[0].target; i++) r = onMatch(r);
    expect(roundOutcome(r)).toBe('playing');
    for (let t = 0; t < 400; t++) r = tick(r, 250);
    expect(roundOutcome(r)).toBe('cleared');

    let f = startRound(0);
    for (let i = 0; i < RUSH_ROUNDS[0].target - 1; i++) f = onMatch(f);
    for (let t = 0; t < 400; t++) f = tick(f, 250);
    expect(roundOutcome(f)).toBe('failed');
  });

  it('pays 5 / 10 / 15 XP per cleared round', () => {
    expect(rushXp(0)).toBe(0);
    expect(rushXp(1)).toBe(5);
    expect(rushXp(2)).toBe(15);
    expect(rushXp(3)).toBe(30);
  });

  it('sums rounds and tracks the best', () => {
    let a = startRound(0);
    for (let i = 0; i < 13; i++) a = onMatch(a);
    let b = startRound(1);
    for (let i = 0; i < 4; i++) b = onMatch(b);
    const res = summarize([a, b]);
    expect(res).toEqual({ roundsCleared: 1, matches: 17, bestCombo: 13, misses: 0 });
    expect(isNewBest(undefined, res)).toBe(true);
    expect(isNewBest({ rounds: 1, matches: 17, combo: 5 }, res)).toBe(false);
    expect(isNewBest({ rounds: 1, matches: 16, combo: 5 }, res)).toBe(true);
    expect(isNewBest({ rounds: 0, matches: 30, combo: 5 }, res)).toBe(true);
    expect(isNewBest(undefined, { roundsCleared: 0, matches: 0, bestCombo: 0, misses: 3 })).toBe(false);
    expect(mergeBest({ rounds: 2, matches: 30, combo: 4 }, res)).toEqual({ rounds: 2, matches: 30, combo: 13 });
  });
});
