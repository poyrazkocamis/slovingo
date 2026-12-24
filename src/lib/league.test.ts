import { describe, expect, it } from 'vitest';
import { TOP_TIER, clampTier, leagueNudge, rowsAround, settleLeague, standings, weekKey, weekPace, zoneFor, type BoardRow, type BoardFor } from './league';

const ME = { id: 'me', name: 'Alex' };
/** Nine other players with XP 300, 270, … 60: a learner's rank is easy to place. */
const others: BoardRow[] = Array.from({ length: 9 }, (_, i) => ({ userId: `r${i}`, nickname: `R${i}`, xp: 300 - i * 30 }));
/** Every week's board: the nine plus you with `xp`. */
const boards =
  (xpByWeek: Record<string, number>, base: BoardRow[] = others): BoardFor =>
  (w) =>
    xpByWeek[w] === undefined ? null : [...base, { userId: 'me', nickname: 'Alex', xp: xpByWeek[w] }];

// Weeks (Monday keys): 2026-11-16, 2026-11-23, 2026-11-30
const W1 = '2026-11-16';
const W2 = '2026-11-23';
const NOW = new Date(2026, 10, 30, 9); // Monday of week 3

describe('league ranking', () => {
  it('ranks by XP, you first on ties, then by name', () => {
    const rows = standings(
      [
        { userId: 'b', nickname: 'Bea', xp: 50 },
        { userId: 'a', nickname: 'Ana', xp: 50 },
        { userId: 'c', nickname: 'Cid', xp: 90 },
      ],
      { id: 'me', name: 'Alex', xp: 50 },
    );
    expect(rows.map((r) => r.name)).toEqual(['Cid', 'Alex', 'Ana', 'Bea']);
    expect(rows[1].isYou).toBe(true);
  });

  it('your row from the server is replaced by your fresher local XP', () => {
    const rows = standings([{ userId: 'me', nickname: 'Alex', xp: 10 }, { userId: 'x', nickname: 'X', xp: 40 }], { ...ME, xp: 60 });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ id: 'me', xp: 60, isYou: true });
  });

  it('a guest view (no me) is just the board', () => {
    expect(standings(others, null).every((r) => !r.isYou)).toBe(true);
  });

  it('negative or fractional XP from the server is cleaned up', () => {
    expect(standings([{ userId: 'x', nickname: 'X', xp: -5 }], null)[0].xp).toBe(0);
    expect(standings([{ userId: 'x', nickname: 'X', xp: 12.6 }], null)[0].xp).toBe(13);
  });
});

describe('league zones on a shared board', () => {
  it('zones follow the ladder ends', () => {
    expect(zoneFor(3, 10, 0)).toBe('up');
    expect(zoneFor(10, 10, 0)).toBe('');
    expect(zoneFor(9, 10, 1)).toBe('down');
    expect(zoneFor(8, 10, 1)).toBe('');
    expect(zoneFor(1, 10, TOP_TIER)).toBe('');
  });

  it('small boards have no zones (three friends are not all "promoted")', () => {
    expect(zoneFor(1, 4, 0)).toBe('');
    expect(zoneFor(1, 5, 0)).toBe('up');
    expect(zoneFor(7, 7, 2)).toBe('');
    expect(zoneFor(8, 8, 2)).toBe('down');
  });
});

describe('league tiers (week end)', () => {
  it('weekKey is the Monday of the week', () => {
    expect(weekKey(new Date(2026, 10, 29, 23))).toBe(W2); // Sunday night
    expect(weekKey(NOW)).toBe('2026-11-30');
  });

  it('an old save without the fields starts this week, no result', () => {
    const r = settleLeague({ xpByDay: { [W2]: 500 } }, NOW, boards({ [W2]: 500 }), ME);
    expect(r).toEqual({ leagueTier: 0, lastLeagueWeek: '2026-11-30', result: null, top3: 0 });
  });

  it('same week: nothing to settle', () => {
    const r = settleLeague({ leagueTier: 2, lastLeagueWeek: '2026-11-30', xpByDay: {} }, NOW, boards({}), ME);
    expect(r.result).toBeNull();
    expect(r.leagueTier).toBe(2);
  });

  it('top 3 are promoted', () => {
    const r = settleLeague({ leagueTier: 0, lastLeagueWeek: W2, xpByDay: { '2026-11-25': 280 } }, NOW, boards({ [W2]: 280 }), ME);
    expect(r.leagueTier).toBe(1);
    expect(r.lastLeagueWeek).toBe('2026-11-30');
    expect(r.result).toMatchObject({ week: W2, rank: 2, size: 10, xp: 280, outcome: 'promoted', fromTier: 0, toTier: 1 });
    expect(r.top3).toBe(1);
  });

  it('the middle stays, the bottom 2 are demoted', () => {
    expect(settleLeague({ leagueTier: 1, lastLeagueWeek: W2, xpByDay: { '2026-11-24': 150 } }, NOW, boards({ [W2]: 150 }), ME).result).toMatchObject({ rank: 6, outcome: 'stayed' });
    const r = settleLeague({ leagueTier: 2, lastLeagueWeek: W2, xpByDay: { '2026-11-29': 10 } }, NOW, boards({ [W2]: 10 }), ME);
    expect(r.leagueTier).toBe(1);
    expect(r.result).toMatchObject({ rank: 10, outcome: 'demoted' });
  });

  it('the ends of the ladder have no zone past them', () => {
    expect(settleLeague({ leagueTier: 0, lastLeagueWeek: W2, xpByDay: { '2026-11-29': 10 } }, NOW, boards({ [W2]: 10 }), ME).leagueTier).toBe(0);
    expect(settleLeague({ leagueTier: TOP_TIER, lastLeagueWeek: W2, xpByDay: { '2026-11-29': 999 } }, NOW, boards({ [W2]: 999 }), ME).result).toMatchObject({ rank: 1, outcome: 'stayed', toTier: TOP_TIER });
  });

  it('a tiny board (2 friends) never promotes and does not count for Prvak', () => {
    const tiny: BoardRow[] = [{ userId: 'f', nickname: 'Friend', xp: 20 }];
    const r = settleLeague({ leagueTier: 0, lastLeagueWeek: W2, xpByDay: { '2026-11-25': 200 } }, NOW, boards({ [W2]: 200 }, tiny), ME);
    expect(r.leagueTier).toBe(0);
    expect(r.result).toMatchObject({ rank: 1, size: 2, outcome: 'stayed' });
    expect(r.top3).toBe(0);
  });

  it('an unknown board (offline) or not being on it does not count', () => {
    expect(settleLeague({ leagueTier: 2, lastLeagueWeek: W2, xpByDay: { '2026-11-24': 400 } }, NOW, () => null, ME)).toEqual({ leagueTier: 2, lastLeagueWeek: '2026-11-30', result: null, top3: 0 });
    expect(settleLeague({ leagueTier: 2, lastLeagueWeek: W2, xpByDay: { '2026-11-24': 400 } }, NOW, () => others, ME).result).toBeNull();
  });

  it('XP from another device on the board counts even when this save has none that week', () => {
    const r = settleLeague({ leagueTier: 0, lastLeagueWeek: W2, xpByDay: {} }, NOW, boards({ [W2]: 400 }), ME);
    expect(r.result).toMatchObject({ rank: 1, xp: 400, outcome: 'promoted' });
  });

  it('skipped weeks: every played week is settled in order, net result reported', () => {
    const later = new Date(2026, 11, 7, 10); // Monday 2026-12-07
    const r = settleLeague({ leagueTier: 1, lastLeagueWeek: W1, xpByDay: { '2026-11-18': 900, '2026-11-30': 260 } }, later, boards({ [W1]: 900, '2026-11-30': 260 }), ME);
    expect(r.leagueTier).toBe(3);
    expect(r.lastLeagueWeek).toBe('2026-12-07');
    expect(r.result).toMatchObject({ week: '2026-11-30', rank: 3, outcome: 'promoted', fromTier: 1, toTier: 3 });
  });

  it('a very old save does not loop forever; the clock going backwards keeps the saved week', () => {
    expect(settleLeague({ leagueTier: 3, lastLeagueWeek: '2019-01-07', xpByDay: {} }, NOW, boards({}), ME)).toEqual({ leagueTier: 3, lastLeagueWeek: '2026-11-30', result: null, top3: 0 });
    expect(settleLeague({ leagueTier: 1, lastLeagueWeek: '2026-12-07', xpByDay: {} }, NOW, boards({}), ME)).toMatchObject({ leagueTier: 1, lastLeagueWeek: '2026-12-07', result: null });
  });

  it('bad saved tiers are clamped', () => {
    expect(clampTier(undefined)).toBe(0);
    expect(clampTier(-3)).toBe(0);
    expect(clampTier(99)).toBe(TOP_TIER);
    expect(clampTier(NaN)).toBe(0);
  });
});

describe('you against last week', () => {
  // Thu 24 Dec 2026; the week before starts on Mon 14 Dec
  const thu = new Date(2026, 11, 24, 20);
  it('compares up to the same weekday', () => {
    expect(weekPace({ '2026-12-14': 30, '2026-12-17': 20, '2026-12-19': 50, '2026-12-21': 25, '2026-12-24': 40 }, thu)).toEqual({ now: 65, then: 50, total: 100 });
  });
  it('is not shown without a last week to race', () => {
    expect(weekPace({ '2026-12-24': 40, '2026-12-13': 90 }, thu)).toBeNull();
  });
});

describe('after-lesson nudge', () => {
  it('moved up', () => {
    expect(leagueNudge(140, 165, others, ME)).toMatchObject({ kind: 'movedUp', rankBefore: 7, rank: 6, other: 'R5' });
  });
  it('close to the next row', () => {
    expect(leagueNudge(100, 110, others, ME)).toMatchObject({ kind: 'close', rank: 8, gap: 10, other: 'R6' });
  });
  it('nothing when first, far away, no XP, or alone on the board', () => {
    expect(leagueNudge(400, 410, others, ME)).toBeNull();
    expect(leagueNudge(0, 5, [{ userId: 'x', nickname: 'X', xp: 999 }], ME)).toBeNull();
    expect(leagueNudge(100, 100, others, ME)).toBeNull();
    expect(leagueNudge(0, 50, [], ME)).toBeNull();
    expect(leagueNudge(0, 50, [{ userId: 'me', nickname: 'Alex', xp: 0 }], ME)).toBeNull();
  });
  it('rows around you stay in range', () => {
    expect(rowsAround(standings(others, { ...ME, xp: 1 })).map((r) => r.id)).toEqual(['r7', 'r8', 'me']);
    expect(rowsAround(standings(others, { ...ME, xp: 999 }))[0].isYou).toBe(true);
    expect(rowsAround(standings(others, { ...ME, xp: 150 })).map((r) => r.id)).toEqual(['r4', 'me', 'r5']);
  });
});
