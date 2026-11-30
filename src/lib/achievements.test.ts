import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, achievementLevel, levelOf, levelUps, type AchievementSource } from './achievements';
import { addMonthQuests, daysLeftInMonth, monthBadgeId, monthKey, MONTH_TARGET, newlyDone, questsFor, addSession, emptyStats } from './quests';
import { CHEST_XP, COSMETICS, rollChest } from './rewards';

const src = (o: Partial<AchievementSource> = {}): AchievementSource => ({ streak: { best: 0, count: 0 }, xpTotal: 0, srs: {}, legendaryCount: 0, leagueTop3: 0, ...o });

describe('achievement levels', () => {
  it('every achievement has strictly rising thresholds', () => {
    for (const a of ACHIEVEMENTS) {
      expect(a.levels.length).toBeGreaterThanOrEqual(5);
      a.levels.forEach((t, i) => i && expect(t).toBeGreaterThan(a.levels[i - 1]));
    }
  });
  it('levelOf: below the first, on a threshold, between, at the top', () => {
    const L = [3, 7, 14];
    expect(levelOf(L, 0)).toMatchObject({ level: 0, next: 3, floor: 0, progress: 0, max: false });
    expect(levelOf(L, 3)).toMatchObject({ level: 1, next: 7, floor: 3, progress: 0 });
    expect(levelOf(L, 5)).toMatchObject({ level: 1, next: 7, progress: 0.5 });
    expect(levelOf(L, 14)).toMatchObject({ level: 3, next: null, progress: 1, max: true });
    expect(levelOf(L, 999).level).toBe(3);
  });
  it('reads each counter from the save (old saves without the optional fields count 0)', () => {
    const s = src({ streak: { best: 8, count: 2 }, xpTotal: 260, srs: Object.fromEntries(Array.from({ length: 26 }, (_, i) => [`w${i}`, {}])) });
    expect(achievementLevel('ogenj', s)).toMatchObject({ value: 8, level: 2, next: 14 });
    expect(achievementLevel('modrec', s)).toMatchObject({ value: 260, level: 2, next: 500 });
    expect(achievementLevel('besednjak', s)).toMatchObject({ value: 26, level: 2 });
    const old = { streak: { best: 0, count: 0 }, xpTotal: 0, srs: {} };
    expect(achievementLevel('legenda', old)).toMatchObject({ value: 0, level: 0, next: 1 });
    expect(achievementLevel('prvak', old)).toMatchObject({ value: 0, level: 0 });
  });
  it('the current streak counts even if best lags behind', () => {
    expect(achievementLevel('ogenj', src({ streak: { best: 2, count: 3 } })).level).toBe(1);
  });
  it('levelUps lists only the counters that crossed a threshold (several levels at once give the new one)', () => {
    const before = src({ xpTotal: 90, legendaryCount: 0 });
    const after = src({ xpTotal: 600, legendaryCount: 1 });
    expect(levelUps(before, after)).toEqual([
      { id: 'modrec', level: 3 },
      { id: 'legenda', level: 1 },
    ]);
    expect(levelUps(after, after)).toEqual([]);
  });
});

describe('quest tiers and the monthly challenge', () => {
  it('each day has a wood XP quest, then silver and gold quests (harder one gold)', () => {
    for (let d = 1; d <= 28; d++) {
      const day = `2026-12-${String(d).padStart(2, '0')}`;
      const qs = questsFor(day, 20);
      expect(qs.map((q) => q.tier)).toEqual(['wood', 'silver', 'gold']);
      expect(qs[0].kind).toBe('xp');
    }
  });
  it('newlyDone lists quests that finished in this session only', () => {
    const qs = questsFor('2026-12-03', 10);
    const a = emptyStats('2026-12-03');
    const b = addSession(a, '2026-12-03', { xp: 12, perfect: false, maxCombo: 2 });
    expect(newlyDone(qs, a, b).map((q) => q.kind)).toEqual(['xp']);
    const c = addSession(b, '2026-12-03', { xp: 12, perfect: false, maxCombo: 2 });
    expect(newlyDone(qs, b, c).some((q) => q.kind === 'xp')).toBe(false);
  });
  it('monthKey and days left (local calendar, today included)', () => {
    expect(monthKey('2026-11-30')).toBe('2026-11');
    expect(monthKey(new Date(2026, 11, 1, 0, 5))).toBe('2026-12');
    expect(daysLeftInMonth(new Date(2026, 10, 30, 23, 0))).toBe(1);
    expect(daysLeftInMonth(new Date(2026, 1, 1))).toBe(28);
    expect(daysLeftInMonth(new Date(2028, 1, 1))).toBe(29);
    expect(monthBadgeId('2026-11')).toBe('month-2026-11');
  });
  it('counts per month, rolls over at the month boundary, and reports reaching the target once', () => {
    let r = addMonthQuests(undefined, '2026-11-30', 19);
    expect(r).toEqual({ monthQuests: { '2026-11': 19 }, reached: null });
    r = addMonthQuests(r.monthQuests, '2026-11-30', 2);
    expect(r.reached).toBe('2026-11');
    expect(r.monthQuests['2026-11']).toBe(21);
    r = addMonthQuests(r.monthQuests, '2026-11-30', 1);
    expect(r.reached).toBeNull(); // past the target: no second badge
    r = addMonthQuests(r.monthQuests, '2026-12-01', 3);
    expect(r.monthQuests).toEqual({ '2026-11': 22, '2026-12': 3 });
    expect(r.reached).toBeNull();
    expect(MONTH_TARGET).toBe(20);
  });
  it('keeps only the latest 24 months', () => {
    let mq = {};
    for (let i = 0; i < 30; i++) mq = addMonthQuests(mq, `${2024 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-10`, 1).monthQuests;
    expect(Object.keys(mq)).toHaveLength(24);
    expect(mq).toHaveProperty('2026-06');
    expect(mq).not.toHaveProperty('2024-01');
  });
});

describe('tiered chests', () => {
  it('pay more XP up the tiers', () => {
    const xp = (t: 'wood' | 'silver' | 'gold', k: number) => rollChest(t, COSMETICS.map((c) => c.id), (() => { let n = 0; return () => (n++ ? k : 0.1); })());
    expect(xp('wood', 0)).toEqual({ kind: 'xp', amount: 20 });
    expect(xp('silver', 0.99)).toEqual({ kind: 'xp', amount: 40 });
    expect(Math.max(...CHEST_XP.wood)).toBeLessThan(Math.min(...CHEST_XP.silver));
    expect(Math.max(...CHEST_XP.silver)).toBeLessThan(Math.min(...CHEST_XP.gold));
  });
  it('only silver and gold can hold a cosmetic straight away; wood boosts are smaller', () => {
    expect(rollChest('wood', [], () => 0.1).kind).toBe('xp');
    expect(rollChest('silver', [], () => 0.1).kind).toBe('cosmetic');
    expect(rollChest('silver', [], () => 0.3).kind).toBe('xp');
    expect(rollChest('wood', [], () => 0.7)).toEqual({ kind: 'boost', lessons: 2 });
    expect(rollChest('silver', [], () => 0.7)).toEqual({ kind: 'boost', lessons: 3 });
    expect(rollChest('gold', [], () => 0.55)).toEqual({ kind: 'freeze', amount: 2 });
  });
});
