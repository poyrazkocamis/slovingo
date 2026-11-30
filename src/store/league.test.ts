import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('league tiers in the store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 30, 9)); // Monday
    useGame.getState().resetAll();
  });
  afterEach(() => vi.useRealTimers());

  // a ten-player board where 5000 XP is first and 3 XP is last
  const ME = { id: 'me', name: 'Alex' };
  const board = (myXp: number) => () => [...Array.from({ length: 9 }, (_, i) => ({ userId: `r${i}`, nickname: `R${i}`, xp: 300 - i * 30 })), { userId: 'me', nickname: 'Alex', xp: myXp }];

  it('an old save without league fields keeps working: starts this week, no result', () => {
    useGame.setState({ leagueTier: undefined, lastLeagueWeek: undefined, leagueResult: undefined, xpByDay: { '2026-11-25': 500 } });
    expect(useGame.getState().settleLeagueWeek(board(500), ME)).toBeNull();
    expect(useGame.getState()).toMatchObject({ leagueTier: 0, lastLeagueWeek: '2026-11-30' });
    expect(useGame.getState().leagueResult ?? null).toBeNull();
  });

  it('a big week promotes once the boards are in and leaves a result to show', () => {
    useGame.setState({ leagueTier: 1, lastLeagueWeek: '2026-11-23', xpByDay: { '2026-11-25': 5000 } });
    // opening the app alone settles nothing (no board yet, e.g. offline or a guest)
    useGame.getState().hydrateDay();
    expect(useGame.getState().lastLeagueWeek).toBe('2026-11-23');
    useGame.getState().settleLeagueWeek(board(5000), ME);
    const g = useGame.getState();
    expect(g.leagueTier).toBe(2);
    expect(g.lastLeagueWeek).toBe('2026-11-30');
    expect(g.leagueResult).toMatchObject({ outcome: 'promoted', rank: 1, fromTier: 1, toTier: 2 });
    // settling again is a no-op, and the result stays until dismissed
    expect(useGame.getState().settleLeagueWeek(board(5000), ME)).toBeNull();
    expect(useGame.getState().leagueResult).toBeTruthy();
    useGame.getState().dismissLeagueResult();
    expect(useGame.getState().leagueResult).toBeNull();
    expect(useGame.getState().leagueTier).toBe(2);
  });

  it('a lesson never settles a week by itself (that needs the real board)', () => {
    useGame.setState({ leagueTier: 2, lastLeagueWeek: '2026-11-23', xpByDay: { '2026-11-24': 3 } });
    useGame.getState().completeLesson({ lessonId: null, correct: 5, total: 5, mistakes: 0, maxCombo: 5, words: [], wordResults: {} } as never);
    const g = useGame.getState();
    expect(g.leagueTier).toBe(2);
    expect(g.leagueResult ?? null).toBeNull();
    expect(g.xpByDay['2026-11-30']).toBeGreaterThan(0);
  });
});
