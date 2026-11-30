import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LEGENDARY, legendaryXp } from '../lib/xp';
import { dayKey } from '../lib/date';
import type { useGame as UseGame } from './game';

// the store persists to localStorage: give the node test environment a tiny in-memory one
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
};

let useGame: typeof UseGame;
beforeAll(async () => {
  useGame = (await import('./game')).useGame;
});

const run = (passed: boolean, banked: number) =>
  useGame.getState().completeLesson({ lessonId: 'u1l1', correct: 13, total: 13, mistakes: passed ? 0 : 1, maxCombo: 7, words: ['zivjo'], wordResults: {}, legendary: { passed, banked } });

describe('legendary XP and record', () => {
  beforeEach(() => {
    useGame.getState().resetAll();
    useGame.setState({ lessons: { u1l1: { completions: 1, bestAccuracy: 0.8, perfect: false, lastAt: '2026-11-01T10:00:00.000Z' } } });
  });

  it('pays a fixed 40, half of it at the checkpoint', () => {
    expect(legendaryXp(true).total).toBe(LEGENDARY.total);
    expect(legendaryXp(false).total).toBe(LEGENDARY.checkpoint);
    expect(LEGENDARY.checkpoint * 2).toBe(LEGENDARY.total);
  });

  it('a pass after the checkpoint adds only the rest, and the summary shows all 40', () => {
    useGame.getState().bankXp(LEGENDARY.checkpoint);
    expect(useGame.getState().xpTotal).toBe(20);
    expect(useGame.getState().xpByDay[dayKey()]).toBe(20);
    const sum = run(true, LEGENDARY.checkpoint);
    expect(sum.xp.total).toBe(40);
    expect(useGame.getState().xpTotal).toBe(40);
    expect(useGame.getState().xpByDay[dayKey()]).toBe(40);
    // the quests count the whole run, and the daily goal (20) was reached in this session
    expect(sum.goalReachedNow).toBe(true);
    expect(useGame.getState().dayStats.xp).toBe(40);
    expect(sum.streakExtended).toBe(true);
  });

  it('a pass marks the lesson legendary (and perfect) and counts it once', () => {
    run(true, 0);
    const rec = useGame.getState().lessons.u1l1;
    expect(rec).toMatchObject({ legendary: true, perfect: true, completions: 2, bestAccuracy: 1 });
    expect(useGame.getState().legendaryCount).toBe(1);
    run(true, 0);
    expect(useGame.getState().legendaryCount).toBe(1);
  });

  it('a fail keeps the banked 20 XP and leaves the record alone', () => {
    useGame.getState().bankXp(LEGENDARY.checkpoint);
    const sum = run(false, LEGENDARY.checkpoint);
    expect(sum.xp.total).toBe(20);
    expect(useGame.getState().xpTotal).toBe(20);
    expect(useGame.getState().lessons.u1l1).toMatchObject({ completions: 1, perfect: false });
    expect(useGame.getState().lessons.u1l1.legendary).toBeUndefined();
    expect(useGame.getState().legendaryCount).toBe(0);
  });

  it('never touches account hearts or an XP boost', () => {
    useGame.setState({ hearts: 2, boostLessons: 2 });
    const sum = run(true, 0);
    expect(useGame.getState().hearts).toBe(2);
    expect(useGame.getState().boostLessons).toBe(2);
    expect(sum.xp.boostMultiplier).toBe(1);
  });

  it('old saves without the new fields still work', () => {
    useGame.setState({ legendaryCount: undefined });
    run(true, 0);
    expect(useGame.getState().legendaryCount).toBe(1);
  });
});
