/**
 * Weekly league.
 *
 * ⚠️ LOCAL-ONLY: there is no backend. Rivals are simulated on-device with deterministic,
 * plausible weekly XP curves. The `LeagueSource` interface is the seam where a real
 * friends/sync service can be plugged in later (e.g. `RemoteLeagueSource`).
 * Tiers (Pohorje → Bled → Piran → Zlatorog) are settled on-device at week end too (`settleLeague`).
 */
import { addDays, dayKey, parseDay, weekId, weekStart } from './date';

export interface Competitor {
  id: string;
  name: string;
  from: string; // home country, shown as a short tag
  avatar: { bg: string; hair: string; skin: string; style: 0 | 1 | 2 };
  xp: number;
  isYou?: boolean;
}

export interface LeagueSource {
  readonly localOnly: boolean;
  /** Running (or, at week end, final) standings for the week containing `now`, in league `tier` (0 = bottom). */
  standings(userWeekXp: number, now: Date, tier?: number): Competitor[];
}

export interface RivalProfile {
  id: string;
  name: string;
  from: string;
  pace: number; // typical XP per week (bottom league)
  skipChance: number; // chance to skip a day
  avatar: Competitor['avatar'];
}

// LOCAL-ONLY rival pool: other Erasmus students. Nine of them are drawn into each week's league.
const RIVALS: RivalProfile[] = [
  { id: 'lucia', name: 'Lucía', from: 'ES', pace: 260, skipChance: 0.15, avatar: { bg: '#ffe2e0', hair: '#4a2e25', skin: '#f2c49c', style: 0 } },
  { id: 'matteo', name: 'Matteo', from: 'IT', pace: 190, skipChance: 0.3, avatar: { bg: '#d4f5dc', hair: '#2e211b', skin: '#e8b48e', style: 1 } },
  { id: 'hanna', name: 'Hanna', from: 'DE', pace: 320, skipChance: 0.1, avatar: { bg: '#fff0c4', hair: '#e0b25a', skin: '#f8d6bf', style: 2 } },
  { id: 'tomas', name: 'Tomás', from: 'PT', pace: 140, skipChance: 0.4, avatar: { bg: '#dbeafe', hair: '#3a2a22', skin: '#c98e63', style: 1 } },
  { id: 'emma', name: 'Emma', from: 'FR', pace: 230, skipChance: 0.2, avatar: { bg: '#c6f1ee', hair: '#8a5634', skin: '#f8d2b3', style: 0 } },
  { id: 'jakub', name: 'Jakub', from: 'PL', pace: 170, skipChance: 0.25, avatar: { bg: '#ffe6cc', hair: '#b07650', skin: '#f6cfae', style: 1 } },
  { id: 'aino', name: 'Aino', from: 'FI', pace: 280, skipChance: 0.12, avatar: { bg: '#e7eff0', hair: '#f0d48a', skin: '#fbe0cc', style: 2 } },
  { id: 'deniz', name: 'Deniz', from: 'TR', pace: 210, skipChance: 0.2, avatar: { bg: '#ffe2e0', hair: '#1f1712', skin: '#d9a47a', style: 0 } },
  { id: 'sofie', name: 'Sofie', from: 'DK', pace: 120, skipChance: 0.45, avatar: { bg: '#d4f5dc', hair: '#c9763a', skin: '#fbe0cc', style: 2 } },
  { id: 'ondrej', name: 'Ondřej', from: 'CZ', pace: 240, skipChance: 0.2, avatar: { bg: '#fff0c4', hair: '#5a3a22', skin: '#f2c49c', style: 1 } },
  { id: 'ines', name: 'Inês', from: 'PT', pace: 200, skipChance: 0.25, avatar: { bg: '#ffe6cc', hair: '#2e211b', skin: '#d9a47a', style: 0 } },
  { id: 'lars', name: 'Lars', from: 'NL', pace: 300, skipChance: 0.15, avatar: { bg: '#dbeafe', hair: '#e0b25a', skin: '#fbe0cc', style: 1 } },
  { id: 'marta', name: 'Marta', from: 'HR', pace: 180, skipChance: 0.3, avatar: { bg: '#c6f1ee', hair: '#4a2e25', skin: '#f6cfae', style: 2 } },
  { id: 'niamh', name: 'Niamh', from: 'IE', pace: 150, skipChance: 0.35, avatar: { bg: '#e7eff0', hair: '#b5532a', skin: '#fbe0cc', style: 0 } },
];

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/** Simulated rival XP for the week so far. Deterministic per (rival, week, day). `scale` = the league's pace. */
export function rivalXp(r: RivalProfile, now: Date, scale = 1): number {
  const start = weekStart(now);
  const week = weekId(now);
  const elapsedDays = (now.getTime() - start.getTime()) / 86_400_000;
  let xp = 0;
  for (let d = 0; d < 7 && d < elapsedDays; d++) {
    const key = `${r.id}|${week}|${d}`;
    if (hash(key + 'skip') < r.skipChance) continue;
    const daily = ((r.pace * scale) / 7) * (0.45 + hash(key) * 1.1);
    const portion = Math.min(1, elapsedDays - d);
    // rivals tend to study in the evening: partial day ramps up late
    const ramp = portion >= 1 ? 1 : Math.pow(portion, 1.6);
    xp += daily * ramp;
  }
  return Math.round(xp / 5) * 5;
}

/* ───────────── tiers ───────────── */

export type TierId = 'pohorje' | 'bled' | 'piran' | 'zlatorog';
export interface Tier {
  id: TierId;
  name: string;
  /** Rival pace multiplier: higher leagues have keener rivals. */
  pace: number;
}

/** The ladder, bottom to top. Saved as an index (`leagueTier`), so keep the order. */
export const TIERS: Tier[] = [
  { id: 'pohorje', name: 'Pohorje', pace: 1 },
  { id: 'bled', name: 'Bled', pace: 1.35 },
  { id: 'piran', name: 'Piran', pace: 1.75 },
  { id: 'zlatorog', name: 'Zlatorog', pace: 2.2 },
];
export const TOP_TIER = TIERS.length - 1;
export const RIVALS_PER_LEAGUE = 9;

export function clampTier(t: number | undefined): number {
  const n = Math.round(Number(t ?? 0));
  return Number.isFinite(n) ? Math.max(0, Math.min(TOP_TIER, n)) : 0;
}

/** Nine rivals out of the pool, drawn per (week, tier) so a new league feels like a new group. Deterministic. */
export function rivalsFor(week: string, tier: number): RivalProfile[] {
  return RIVALS.map((r) => ({ r, k: hash(`${r.id}|${week}|${tier}`) }))
    .sort((a, b) => a.k - b.k)
    .slice(0, RIVALS_PER_LEAGUE)
    .map((x) => x.r);
}

export class LocalLeagueSource implements LeagueSource {
  readonly localOnly = true;
  standings(userWeekXp: number, now: Date, tier = 0): Competitor[] {
    const t = clampTier(tier);
    const list: Competitor[] = rivalsFor(weekId(now), t).map((r) => ({ id: r.id, name: r.name, from: r.from, avatar: r.avatar, xp: rivalXp(r, now, TIERS[t].pace) }));
    list.push({ id: 'you', name: 'You', from: 'MB', avatar: { bg: '#c6f1ee', hair: '#17343d', skin: '#f8d2b3', style: 1 }, xp: userWeekXp, isYou: true });
    return list.sort((a, b) => b.xp - a.xp || (a.isYou ? -1 : b.isYou ? 1 : 0));
  }
}

export const leagueSource: LeagueSource = new LocalLeagueSource();

export function userWeekXp(xpByDay: Record<string, number>, now: Date): number {
  const start = dayKey(weekStart(now));
  let total = 0;
  for (let i = 0; i < 7; i++) total += xpByDay[addDays(start, i)] ?? 0;
  return total;
}

export const PROMOTE = 3;
export const DEMOTE = 2;

export function daysLeftInWeek(now: Date): number {
  const end = weekStart(now);
  end.setDate(end.getDate() + 7);
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
}

/** Does this tier have a promotion / demotion zone? (none above the top, none below the bottom) */
export const canPromote = (tier: number) => clampTier(tier) < TOP_TIER;
export const canDemote = (tier: number) => clampTier(tier) > 0;

export type Zone = 'up' | 'down' | '';
export function zoneFor(rank: number, size: number, tier: number): Zone {
  if (rank <= PROMOTE && canPromote(tier)) return 'up';
  if (rank > size - DEMOTE && canDemote(tier)) return 'down';
  return '';
}

/* ───────────── week end ───────────── */

export type WeekOutcome = 'promoted' | 'stayed' | 'demoted';

export interface LeagueWeekResult {
  /** Monday dayKey of the (last) week that ended. */
  week: string;
  rank: number;
  size: number;
  xp: number;
  outcome: WeekOutcome;
  fromTier: number;
  toTier: number;
}

/** Monday dayKey of the week containing `now`: the format of `lastLeagueWeek`. */
export const weekKey = (now: Date) => dayKey(weekStart(now));

/** The last moment of the week that starts on Monday `week`: rivals have their full week in. */
export function weekEnd(week: string): Date {
  return new Date(parseDay(addDays(week, 7)).getTime() - 1);
}

export interface LeagueState {
  leagueTier?: number;
  lastLeagueWeek?: string;
  xpByDay: Record<string, number>;
}

/**
 * Settles every week that ended since `lastLeagueWeek`, in order. Rules:
 * - top PROMOTE move up a tier, bottom DEMOTE move down (no zone past either end of the ladder);
 * - a week the learner earned no XP in doesn't count: they weren't entered and the tier stays (forgiving);
 * - an old save without the fields simply starts this week in its tier (no result screen).
 * `result` is the latest counted week, with `fromTier` = the tier before all of it and the net outcome.
 * `top3` counts the settled weeks finished in the top 3 (for the "Prvak" achievement).
 */
export function settleLeague(s: LeagueState, now: Date, source: LeagueSource = leagueSource): { leagueTier: number; lastLeagueWeek: string; result: LeagueWeekResult | null; top3: number } {
  const current = weekKey(now);
  const start = clampTier(s.leagueTier);
  // first run, or the clock went backwards: nothing to settle
  if (!s.lastLeagueWeek || s.lastLeagueWeek >= current) return { leagueTier: start, lastLeagueWeek: s.lastLeagueWeek && s.lastLeagueWeek > current ? s.lastLeagueWeek : current, result: null, top3: 0 };
  let tier = start;
  let top3 = 0;
  let last: Pick<LeagueWeekResult, 'week' | 'rank' | 'size' | 'xp'> | null = null;
  // only the last ~year of skipped weeks is walked (XP older than that can't change anything meaningful)
  let w = s.lastLeagueWeek;
  if (addDays(w, 7 * 60) < current) w = addDays(current, -7 * 60);
  for (; w < current; w = addDays(w, 7)) {
    const end = weekEnd(w);
    const xp = userWeekXp(s.xpByDay, end);
    if (xp <= 0) continue;
    const rows = source.standings(xp, end, tier);
    const rank = rows.findIndex((r) => r.isYou) + 1;
    const zone = zoneFor(rank, rows.length, tier);
    tier = clampTier(tier + (zone === 'up' ? 1 : zone === 'down' ? -1 : 0));
    if (rank <= 3) top3++;
    last = { week: w, rank, size: rows.length, xp };
  }
  const result: LeagueWeekResult | null = last ? { ...last, fromTier: start, toTier: tier, outcome: tier > start ? 'promoted' : tier < start ? 'demoted' : 'stayed' } : null;
  return { leagueTier: tier, lastLeagueWeek: current, result, top3 };
}

/* ───────────── after-lesson nudge ───────────── */

export interface LeagueNudge {
  kind: 'movedUp' | 'close';
  rankBefore: number;
  rank: number;
  /** XP still needed to pass the next row up ('close' only). */
  gap: number;
  /** Who you just passed ('movedUp') or would pass next ('close'). */
  other: string;
  rows: Competitor[];
}

/** Gaps bigger than this aren't worth an interstitial: it would just be noise. */
export const NUDGE_MAX_GAP = 40;

/**
 * What the after-lesson league interstitial should say, or null when it adds nothing
 * (rank unchanged and either already first or the next row is far away).
 */
export function leagueNudge(weekXpBefore: number, weekXpAfter: number, now: Date, tier: number, source: LeagueSource = leagueSource): LeagueNudge | null {
  if (weekXpAfter <= weekXpBefore) return null;
  const before = source.standings(weekXpBefore, now, tier);
  const rows = source.standings(weekXpAfter, now, tier);
  const rankBefore = before.findIndex((r) => r.isYou) + 1;
  const rank = rows.findIndex((r) => r.isYou) + 1;
  if (rank < rankBefore) return { kind: 'movedUp', rankBefore, rank, gap: 0, other: rows[rank]?.name ?? '', rows };
  if (rank <= 1) return null;
  const ahead = rows[rank - 2];
  // ties sort you first, so matching their XP is enough to pass
  const gap = Math.max(1, ahead.xp - weekXpAfter);
  if (gap > NUDGE_MAX_GAP) return null;
  return { kind: 'close', rankBefore, rank, gap, other: ahead.name, rows };
}

/** Up to `n` rows centred on you, for the interstitial. */
export function rowsAround(rows: Competitor[], n = 3): Competitor[] {
  const i = rows.findIndex((r) => r.isYou);
  const from = Math.max(0, Math.min(rows.length - n, i - Math.floor(n / 2)));
  return rows.slice(from, from + n);
}
