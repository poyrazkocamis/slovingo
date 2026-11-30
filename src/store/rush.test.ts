import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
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

describe('Word rush in the store', () => {
  beforeEach(() => useGame.getState().resetAll());

  it('old saves have no rushBest and still work', () => {
    expect(useGame.getState().rushBest).toBeUndefined();
  });

  it('pays 15 XP for two cleared rounds through the daily total, never boosted', () => {
    useGame.setState({ boostLessons: 2 });
    const { summary, newBest } = useGame.getState().finishRush({ roundsCleared: 2, matches: 31, bestCombo: 9, misses: 2 });
    expect(summary?.xp.total).toBe(15);
    expect(useGame.getState().xpTotal).toBe(15);
    expect(useGame.getState().xpByDay[dayKey()]).toBe(15);
    expect(useGame.getState().boostLessons).toBe(2);
    expect(useGame.getState().streak.count).toBe(1);
    expect(newBest).toBe(true);
    expect(useGame.getState().rushBest).toEqual({ rounds: 2, matches: 31, combo: 9 });
  });

  it('no cleared round: no XP or streak, but the best is still saved', () => {
    const { summary, newBest } = useGame.getState().finishRush({ roundsCleared: 0, matches: 7, bestCombo: 4, misses: 1 });
    expect(summary).toBeNull();
    expect(useGame.getState().xpTotal).toBe(0);
    expect(useGame.getState().streak.count).toBe(0);
    expect(newBest).toBe(true);
    // a worse game later is not a best, but the best combo is kept at its max
    const again = useGame.getState().finishRush({ roundsCleared: 0, matches: 5, bestCombo: 6, misses: 0 });
    expect(again.newBest).toBe(false);
    expect(useGame.getState().rushBest).toEqual({ rounds: 0, matches: 7, combo: 6 });
  });
});
