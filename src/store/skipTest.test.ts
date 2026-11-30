import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SKIP_XP } from '../lib/xp';
import { dayKey } from '../lib/date';
import { LESSON_BY_ID } from '../content/units';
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

const res = { correct: 11, mistakes: 1, maxCombo: 6, wordResults: { zivjo: 'again' as const, kruh: 'good' as const } };
const skippedU1 = ['u1l2', 'u1l3', 'u1l4', 'u1l5', 'u1l6'];

describe('skip test pass / fail', () => {
  beforeEach(() => {
    useGame.getState().resetAll();
    useGame.setState({ hearts: 3, heartsUpdatedAt: Date.now(), lessons: { u1l1: { completions: 2, bestAccuracy: 0.9, perfect: true, lastAt: '2026-11-01T10:00:00.000Z' } } });
  });

  it('a pass marks the skipped lessons done with the flag, keeps played ones, and pays SKIP_XP', () => {
    const sum = useGame.getState().passSkipTest('u2', res)!;
    const g = useGame.getState();
    expect(sum.xp.total).toBe(SKIP_XP);
    expect(g.xpTotal).toBe(SKIP_XP);
    expect(g.xpByDay[dayKey()]).toBe(SKIP_XP);
    expect(g.lessons.u1l1).toMatchObject({ completions: 2, perfect: true });
    expect(g.lessons.u1l1.skipped).toBeUndefined();
    for (const id of [...skippedU1, 'u1-review']) expect(g.lessons[id], id).toMatchObject({ skipped: true, completions: 0, perfect: false });
    expect(g.lessons.u2l1).toBeUndefined();
    expect(g.claimedChests).toEqual(expect.arrayContaining(['chest-u1-3', 'chest-u1-7']));
    expect(g.chests.filter((c) => c.id.startsWith('chest-'))).toEqual([]); // closed for good, not handed out
    expect(g.streak.count).toBe(1);
  });

  it('adds the skipped words to SRS, graded by the test, and nothing from the unit ahead', () => {
    useGame.getState().passSkipTest('u2', res);
    const srs = useGame.getState().srs;
    for (const w of skippedU1.flatMap((id) => LESSON_BY_ID[id].newWords)) expect(srs[w], w).toBeDefined();
    expect(srs.zivjo).toBeUndefined(); // u1l1 was played, not skipped: not the test's to add
    expect(srs.kruh).toBeUndefined(); // a u2 word seen in the peek isn't learned yet
    expect(LESSON_BY_ID.u2l3.newWords.some((w) => srs[w])).toBe(false);
  });

  it('account hearts, boosts and the practice count are untouched', () => {
    useGame.setState({ boostLessons: 2 });
    useGame.getState().passSkipTest('u2', res);
    const g = useGame.getState();
    expect(g.hearts).toBe(3);
    expect(g.boostLessons).toBe(2);
    expect(g.practiceCount).toBe(0);
  });

  it('only the unit on offer can be passed, and only once', () => {
    expect(useGame.getState().passSkipTest('u3', res)).toBeNull();
    expect(useGame.getState().xpTotal).toBe(0);
    useGame.getState().passSkipTest('u2', res);
    expect(useGame.getState().passSkipTest('u2', res)).toBeNull();
    expect(useGame.getState().xpTotal).toBe(SKIP_XP);
  });

  it('playing a skipped lesson later drops the flag', () => {
    useGame.getState().passSkipTest('u2', res);
    useGame.getState().completeLesson({ lessonId: 'u1l3', correct: 10, total: 10, mistakes: 0, maxCombo: 10, words: [], wordResults: {} });
    expect(useGame.getState().lessons.u1l3).toMatchObject({ completions: 1, perfect: true });
    expect(useGame.getState().lessons.u1l3.skipped).toBeUndefined();
  });

  it('an old save without the flag rehydrates and can still skip', async () => {
    mem.set('slovingo-save-v1', JSON.stringify({ state: { onboarded: true, lessons: { u1l1: { completions: 1, bestAccuracy: 1, perfect: true, lastAt: '2026-11-01T10:00:00.000Z' } } }, version: 0 }));
    await useGame.persist.rehydrate();
    expect(useGame.getState().lessons.u1l1.skipped).toBeUndefined();
    expect(useGame.getState().passSkipTest('u2', res)).not.toBeNull();
    expect(useGame.getState().lessons.u1l2.skipped).toBe(true);
  });
});
