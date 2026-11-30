import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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

/** A flawless 12-in-a-row session: the XP quest (goal 10), combo and perfect quests all finish; lessons need 2–3. */
const run = (): LessonResultInput => ({ lessonId: null, correct: 12, total: 12, mistakes: 0, maxCombo: 12, words: [], wordResults: {} });
const at = (iso: string) => vi.setSystemTime(new Date(iso));
/** Three sessions finish all three quests of a day. */
const fullDay = () => [0, 1, 2].map(() => useGame.getState().completeLesson(run()));

describe('monthly challenge in the store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    at('2026-11-10T09:00:00');
    useGame.getState().resetAll();
    useGame.setState({ dailyGoal: 10, onboarded: true });
  });
  afterEach(() => vi.useRealTimers());

  it('each finished quest pays its own tiered chest, once', () => {
    const sums = fullDay();
    const chests = sums.flatMap((s) => s.newChests).filter((c) => c.id.startsWith('quest-'));
    expect(chests.map((c) => c.tier).sort()).toEqual(['gold', 'silver', 'wood']);
    expect(chests.map((c) => c.id).sort()).toEqual(['quest-2026-11-10-0', 'quest-2026-11-10-1', 'quest-2026-11-10-2']);
    // more sessions the same day: nothing new
    expect(useGame.getState().completeLesson(run()).newChests.filter((c) => c.id.startsWith('quest-'))).toEqual([]);
    expect(useGame.getState().monthQuests).toEqual({ '2026-11': 3 });
  });

  it('the summary reports the month bar before and after', () => {
    const [a] = fullDay();
    expect(a.month.month).toBe('2026-11');
    expect(a.month.before).toBe(0);
    expect(a.month.after).toBeGreaterThan(0);
    expect(useGame.getState().completeLesson(run()).month).toEqual({ month: '2026-11', before: 3, after: 3 });
  });

  it('counts across days and rolls over to a fresh month', () => {
    at('2026-11-29T20:00:00');
    fullDay();
    at('2026-11-30T23:30:00');
    fullDay();
    expect(useGame.getState().monthQuests).toEqual({ '2026-11': 6 });
    at('2026-12-01T00:10:00');
    const [first] = fullDay();
    expect(first.month.month).toBe('2026-12');
    expect(first.month.before).toBe(0);
    expect(useGame.getState().monthQuests).toEqual({ '2026-11': 6, '2026-12': 3 });
  });

  it('20 quests in a month earn its medallion exactly once; a short month earns nothing', () => {
    // November: only 6 quests (2 days) → no badge
    at('2026-11-29T12:00:00');
    fullDay();
    at('2026-11-30T12:00:00');
    fullDay();
    let earned: string[] = [];
    for (let d = 1; d <= 8; d++) {
      at(`2026-12-0${d}T12:00:00`);
      for (const s of fullDay()) if (s.monthBadge) earned.push(s.monthBadge);
    }
    expect(earned).toEqual(['month-2026-12']);
    expect(useGame.getState().badges).toEqual([{ id: 'month-2026-12', at: '2026-12-07' }]);
    expect(useGame.getState().monthQuests?.['2026-12']).toBe(24);
    // January starts again at 0
    at('2027-01-01T12:00:00');
    earned = fullDay().flatMap((s) => (s.monthBadge ? [s.monthBadge] : []));
    expect(earned).toEqual([]);
    expect(useGame.getState().monthQuests?.['2027-01']).toBe(3);
  });

  it('an old save without monthQuests / badges / leagueTop3 keeps working', () => {
    useGame.setState({ monthQuests: undefined, badges: undefined, leagueTop3: undefined });
    const sums = fullDay();
    expect(sums.some((s) => s.month.after > 0)).toBe(true);
    expect(useGame.getState().monthQuests).toEqual({ '2026-11': 3 });
    expect(useGame.getState().badges).toBeUndefined();
  });

  it('achievement level-ups come with the session that caused them', () => {
    useGame.setState({ xpTotal: 95 });
    const s = useGame.getState().completeLesson(run());
    expect(s.achievementUps).toContainEqual({ id: 'modrec', level: 1 });
    const again = useGame.getState().completeLesson(run());
    expect(again.achievementUps.find((u) => u.id === 'modrec')).toBeUndefined();
  });

  it('league weeks finished in the top 3 add to leagueTop3', () => {
    // a big week in the bottom tier, settled the next Monday
    at('2026-11-25T12:00:00');
    useGame.setState({ leagueTier: 0, lastLeagueWeek: '2026-11-23', xpByDay: { '2026-11-25': 5000 }, leagueTop3: 1 });
    at('2026-12-01T09:00:00');
    const board = () => [...Array.from({ length: 9 }, (_, i) => ({ userId: `r${i}`, nickname: `R${i}`, xp: 300 - i * 30 })), { userId: 'me', nickname: 'Alex', xp: 5000 }];
    useGame.getState().settleLeagueWeek(board, { id: 'me', name: 'Alex' });
    expect(useGame.getState().leagueTop3).toBe(2);
    expect(useGame.getState().leagueTier).toBe(1);
    // settling again the same week adds nothing
    useGame.getState().settleLeagueWeek(board, { id: 'me', name: 'Alex' });
    expect(useGame.getState().leagueTop3).toBe(2);
  });
});
