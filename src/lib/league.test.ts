import { describe, expect, it } from 'vitest';
import {
  LocalLeagueSource,
  TOP_TIER,
  clampTier,
  leagueNudge,
  rivalsFor,
  rowsAround,
  settleLeague,
  weekKey,
  zoneFor,
  type Competitor,
  type LeagueSource,
} from './league';

/** Rivals with fixed XP 300, 270, … 60 (9 of them): a learner's rank is easy to place. */
const fixed: LeagueSource = {
  localOnly: true,
  standings(you: number) {
    const rows: Competitor[] = Array.from({ length: 9 }, (_, i) => ({ id: `r${i}`, name: `R${i}`, from: 'XX', avatar: { bg: '', hair: '', skin: '', style: 0 }, xp: 300 - i * 30 }));
    rows.push({ id: 'you', name: 'You', from: 'MB', avatar: { bg: '', hair: '', skin: '', style: 0 }, xp: you, isYou: true });
    return rows.sort((a, b) => b.xp - a.xp || (a.isYou ? -1 : b.isYou ? 1 : 0));
  },
};

// Weeks (Monday keys): 2026-11-16, 2026-11-23, 2026-11-30
const W1 = '2026-11-16';
const W2 = '2026-11-23';
const wed = (key: string) => new Date(new Date(`${key}T12:00:00`).getTime() + 2 * 86_400_000);
const NOW = new Date(2026, 10, 30, 9); // Monday of week 3

describe('league tiers (week end)', () => {
  it('weekKey is the Monday of the week', () => {
    expect(weekKey(new Date(2026, 10, 29, 23))).toBe(W2); // Sunday night
    expect(weekKey(NOW)).toBe('2026-11-30');
  });

  it('an old save without the fields starts this week, no result', () => {
    const r = settleLeague({ xpByDay: { [W2]: 500 } }, NOW, fixed);
    expect(r).toEqual({ leagueTier: 0, lastLeagueWeek: '2026-11-30', result: null, top3: 0 });
  });

  it('same week: nothing to settle', () => {
    const r = settleLeague({ leagueTier: 2, lastLeagueWeek: '2026-11-30', xpByDay: {} }, NOW, fixed);
    expect(r.result).toBeNull();
    expect(r.leagueTier).toBe(2);
  });

  it('top 3 are promoted', () => {
    const r = settleLeague({ leagueTier: 0, lastLeagueWeek: W2, xpByDay: { '2026-11-25': 280 } }, NOW, fixed);
    expect(r.leagueTier).toBe(1);
    expect(r.lastLeagueWeek).toBe('2026-11-30');
    expect(r.result).toMatchObject({ week: W2, rank: 2, size: 10, xp: 280, outcome: 'promoted', fromTier: 0, toTier: 1 });
  });

  it('the middle stays', () => {
    const r = settleLeague({ leagueTier: 1, lastLeagueWeek: W2, xpByDay: { '2026-11-24': 150 } }, NOW, fixed);
    expect(r.leagueTier).toBe(1);
    expect(r.result).toMatchObject({ rank: 6, outcome: 'stayed', fromTier: 1, toTier: 1 });
  });

  it('the bottom 2 are demoted', () => {
    const r = settleLeague({ leagueTier: 2, lastLeagueWeek: W2, xpByDay: { '2026-11-29': 10 } }, NOW, fixed);
    expect(r.leagueTier).toBe(1);
    expect(r.result).toMatchObject({ rank: 10, outcome: 'demoted', fromTier: 2, toTier: 1 });
  });

  it('the bottom tier has no demotion', () => {
    const r = settleLeague({ leagueTier: 0, lastLeagueWeek: W2, xpByDay: { '2026-11-29': 10 } }, NOW, fixed);
    expect(r.leagueTier).toBe(0);
    expect(r.result).toMatchObject({ rank: 10, outcome: 'stayed' });
  });

  it('the top tier has no promotion', () => {
    const r = settleLeague({ leagueTier: TOP_TIER, lastLeagueWeek: W2, xpByDay: { '2026-11-29': 999 } }, NOW, fixed);
    expect(r.leagueTier).toBe(TOP_TIER);
    expect(r.result).toMatchObject({ rank: 1, outcome: 'stayed', toTier: TOP_TIER });
  });

  it('a week with no XP does not count (no demotion for being away)', () => {
    const r = settleLeague({ leagueTier: 2, lastLeagueWeek: W2, xpByDay: { '2026-11-15': 400 } }, NOW, fixed);
    expect(r).toEqual({ leagueTier: 2, lastLeagueWeek: '2026-11-30', result: null, top3: 0 });
  });

  it('skipped weeks: every played week is settled in order, net result reported', () => {
    // W1 rank 1 (promote 1→2), W2 nothing, … opened again two weeks later
    const later = new Date(2026, 11, 7, 10); // Monday 2026-12-07
    const r = settleLeague({ leagueTier: 1, lastLeagueWeek: W1, xpByDay: { '2026-11-18': 900, '2026-11-30': 260 } }, later, fixed);
    // W1: rank 1 → tier 2; W2: no XP; W3 (11-30): 260 = rank 3 → tier 3
    expect(r.leagueTier).toBe(3);
    expect(r.lastLeagueWeek).toBe('2026-12-07');
    expect(r.result).toMatchObject({ week: '2026-11-30', rank: 3, outcome: 'promoted', fromTier: 1, toTier: 3 });
  });

  it('up then down nets out as stayed', () => {
    const later = new Date(2026, 11, 7, 10);
    const r = settleLeague({ leagueTier: 1, lastLeagueWeek: W1, xpByDay: { '2026-11-18': 900, '2026-11-24': 5 } }, later, fixed);
    expect(r.leagueTier).toBe(1);
    expect(r.result).toMatchObject({ week: W2, outcome: 'stayed', fromTier: 1, toTier: 1 });
  });

  it('a very old save does not loop forever and still lands on this week', () => {
    const r = settleLeague({ leagueTier: 3, lastLeagueWeek: '2019-01-07', xpByDay: {} }, NOW, fixed);
    expect(r).toEqual({ leagueTier: 3, lastLeagueWeek: '2026-11-30', result: null, top3: 0 });
  });

  it('the clock going backwards keeps the saved week', () => {
    const r = settleLeague({ leagueTier: 1, lastLeagueWeek: '2026-12-07', xpByDay: {} }, NOW, fixed);
    expect(r).toMatchObject({ leagueTier: 1, lastLeagueWeek: '2026-12-07', result: null, top3: 0 });
  });

  it('bad saved tiers are clamped', () => {
    expect(clampTier(undefined)).toBe(0);
    expect(clampTier(-3)).toBe(0);
    expect(clampTier(99)).toBe(TOP_TIER);
    expect(clampTier(NaN)).toBe(0);
  });

  it('works with the real local source too, across all tiers', () => {
    const src = new LocalLeagueSource();
    for (let t = 0; t <= TOP_TIER; t++) {
      const big = settleLeague({ leagueTier: t, lastLeagueWeek: W2, xpByDay: { '2026-11-25': 5000 } }, NOW, src);
      expect(big.result?.rank).toBe(1);
      expect(big.leagueTier).toBe(Math.min(TOP_TIER, t + 1));
      const tiny = settleLeague({ leagueTier: t, lastLeagueWeek: W2, xpByDay: { '2026-11-25': 1 } }, NOW, src);
      expect(tiny.result?.rank).toBe(10);
      expect(tiny.leagueTier).toBe(Math.max(0, t - 1));
    }
  });
});

describe('league zones and rivals', () => {
  it('zones follow the ladder ends', () => {
    expect(zoneFor(3, 10, 0)).toBe('up');
    expect(zoneFor(10, 10, 0)).toBe('');
    expect(zoneFor(9, 10, 1)).toBe('down');
    expect(zoneFor(8, 10, 1)).toBe('');
    expect(zoneFor(1, 10, TOP_TIER)).toBe('');
  });

  it('nine distinct rivals per week and tier, deterministic', () => {
    const a = rivalsFor('2026-W48', 1);
    expect(a).toHaveLength(9);
    expect(new Set(a.map((r) => r.id)).size).toBe(9);
    expect(rivalsFor('2026-W48', 1)).toEqual(a);
  });

  it('higher tiers have keener rivals', () => {
    const src = new LocalLeagueSource();
    const sun = new Date(2026, 10, 29, 22);
    const avg = (t: number) => src.standings(0, sun, t).reduce((s, c) => s + c.xp, 0);
    expect(avg(TOP_TIER)).toBeGreaterThan(avg(0));
  });
});

describe('after-lesson nudge', () => {
  const now = wed(W2);
  it('moved up', () => {
    const n = leagueNudge(140, 165, now, 0, fixed);
    expect(n).toMatchObject({ kind: 'movedUp', rankBefore: 7, rank: 6, other: 'R5' });
  });
  it('close to the next row', () => {
    const n = leagueNudge(100, 110, now, 0, fixed); // next row R6 = 120
    expect(n).toMatchObject({ kind: 'close', rank: 8, gap: 10, other: 'R6' });
  });
  it('nothing when first or far away or no XP', () => {
    expect(leagueNudge(400, 410, now, 0, fixed)).toBeNull();
    expect(leagueNudge(0, 5, now, 0, { localOnly: true, standings: (you) => [{ ...fixed.standings(0, now)[0], xp: 999 }, { id: 'you', name: 'You', from: '', avatar: { bg: '', hair: '', skin: '', style: 0 }, xp: you, isYou: true }] })).toBeNull();
    expect(leagueNudge(100, 100, now, 0, fixed)).toBeNull();
  });
  it('rows around you stay in range', () => {
    const rows = fixed.standings(1, now);
    expect(rowsAround(rows).map((r) => r.id)).toEqual(['r7', 'r8', 'you']);
    expect(rowsAround(fixed.standings(999, now))[0].isYou).toBe(true);
    expect(rowsAround(fixed.standings(150, now)).map((r) => r.id)).toEqual(['r4', 'you', 'r5']);
  });
});
