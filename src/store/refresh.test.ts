import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, dayKey } from '../lib/date';
import type { useGame as UseGame, LessonResultInput } from './game';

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

/** Chests from this feature's test subject only (quests pay their own chests too). */
const ref = (cs: { id: string }[]) => cs.filter((c) => c.id.startsWith('refresh-'));

const run = (extra: Partial<LessonResultInput> = {}): LessonResultInput => ({ lessonId: null, correct: 12, total: 12, mistakes: 0, maxCombo: 12, words: ['kruh', 'kava'], wordResults: {}, ...extra });

describe('Daily refresh chest', () => {
  beforeEach(() => {
    useGame.getState().resetAll();
    useGame.setState({ dailyGoal: 999 }); // keep the daily-goal chest out of the way
  });

  it('the first refresh of the day grants one wood chest and marks the day', () => {
    const today = dayKey();
    const a = useGame.getState().completeLesson(run({ refresh: true }));
    expect(ref(a.newChests)).toEqual([{ id: `refresh-${today}`, source: 'Daily refresh', tier: 'wood' }]);
    expect(useGame.getState().refreshDone?.[today]).toBe(true);
    // a second run the same day: practice as usual, no chest
    const b = useGame.getState().completeLesson(run({ refresh: true }));
    expect(ref(b.newChests)).toEqual([]);
    expect(useGame.getState().chests.filter((c) => c.id.startsWith('refresh-'))).toHaveLength(1);
  });

  it('other practice never marks the day', () => {
    const s = useGame.getState().completeLesson(run());
    expect(ref(s.newChests)).toEqual([]);
    expect(useGame.getState().refreshDone?.[dayKey()]).toBeUndefined();
  });

  it('keeps only the last two weeks of days', () => {
    const today = dayKey();
    useGame.setState({ refreshDone: { [addDays(today, -30)]: true, [addDays(today, -3)]: true } });
    useGame.getState().completeLesson(run({ refresh: true }));
    expect(Object.keys(useGame.getState().refreshDone ?? {}).sort()).toEqual([addDays(today, -3), today].sort());
  });

  it('an old save without refreshDone works', () => {
    useGame.setState({ refreshDone: undefined });
    const s = useGame.getState().completeLesson(run({ refresh: true }));
    expect(ref(s.newChests).map((c) => c.id)).toEqual([`refresh-${dayKey()}`]);
  });
});
