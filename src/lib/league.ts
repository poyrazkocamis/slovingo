/**
 * Weekly league: one shared board of real Slovingo users (see `src/cloud/`), ranked by XP earned this ISO week.
 *
 * There are no simulated rivals any more. The board comes from Supabase (`weekly_xp` + `profiles.nickname`);
 * guests have no league. Tiers (Pohorje → Bled → Piran → Zlatorog) are a personal ladder on top of the shared
 * board: at week end the top PROMOTE move up a tier and the bottom DEMOTE move down, but only once the board is
 * big enough for that to mean something (MIN_FOR_PROMOTION / MIN_FOR_DEMOTION players). See DECISIONS.md.
 */
import { addDays, dayKey, parseDay, weekStart } from './date';

export interface Competitor {
  id: string;
  name: string;
  xp: number;
  isYou?: boolean;
}

/** One row of a week's board as it comes from the server. */
export interface BoardRow {
  userId: string;
  nickname: string;
  xp: number;
}

/**
 * The ranked table: everyone on the board plus you (your row from the board is replaced by `me`, which has the
 * freshest local XP). Highest XP first; ties put you first (matching someone is enough to pass them), then by name.
 */
export function standings(board: BoardRow[], me: { id: string; name: string; xp: number } | null): Competitor[] {
  const rows: Competitor[] = board.filter((r) => !me || r.userId !== me.id).map((r) => ({ id: r.userId, name: r.nickname, xp: Math.max(0, Math.round(r.xp)) }));
  if (me) rows.push({ id: me.id, name: me.name, xp: Math.max(0, Math.round(me.xp)), isYou: true });
  return rows.sort((a, b) => b.xp - a.xp || (a.isYou ? -1 : b.isYou ? 1 : 0) || a.name.localeCompare(b.name));
}

/* ───────────── tiers ───────────── */

export type TierId = 'pohorje' | 'bled' | 'piran' | 'zlatorog';
export interface Tier {
  id: TierId;
  name: string;
}

/** The ladder, bottom to top. Saved as an index (`leagueTier`), so keep the order. */
export const TIERS: Tier[] = [
  { id: 'pohorje', name: 'Pohorje' },
  { id: 'bled', name: 'Bled' },
  { id: 'piran', name: 'Piran' },
  { id: 'zlatorog', name: 'Zlatorog' },
];
export const TOP_TIER = TIERS.length - 1;

export function clampTier(t: number | undefined): number {
  const n = Math.round(Number(t ?? 0));
  return Number.isFinite(n) ? Math.max(0, Math.min(TOP_TIER, n)) : 0;
}

export function userWeekXp(xpByDay: Record<string, number>, now: Date): number {
  const start = dayKey(weekStart(now));
  let total = 0;
  for (let i = 0; i < 7; i++) total += xpByDay[addDays(start, i)] ?? 0;
  return total;
}

export const PROMOTE = 3;
export const DEMOTE = 2;
/** A promotion zone only once the board has this many players (with 3 friends, "top 3" would be everyone). */
export const MIN_FOR_PROMOTION = 5;
/** A demotion zone only on a board this big. */
export const MIN_FOR_DEMOTION = 8;

export function daysLeftInWeek(now: Date): number {
  const end = weekStart(now);
  end.setDate(end.getDate() + 7);
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
}

/** Does this tier have a promotion / demotion zone? (none above the top, none below the bottom) */
export const canPromote = (tier: number) => clampTier(tier) < TOP_TIER;
export const canDemote = (tier: number) => clampTier(tier) > 0;
/** Zones on a board of `size` players for someone in `tier`. */
export const hasUpZone = (size: number, tier: number) => size >= MIN_FOR_PROMOTION && canPromote(tier);
export const hasDownZone = (size: number, tier: number) => size >= MIN_FOR_DEMOTION && canDemote(tier);

export type Zone = 'up' | 'down' | '';
export function zoneFor(rank: number, size: number, tier: number): Zone {
  if (rank <= PROMOTE && hasUpZone(size, tier)) return 'up';
  if (rank > size - DEMOTE && hasDownZone(size, tier)) return 'down';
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

/** The last moment of the week that starts on Monday `week`. */
export function weekEnd(week: string): Date {
  return new Date(parseDay(addDays(week, 7)).getTime() - 1);
}

export interface LeagueState {
  leagueTier?: number;
  lastLeagueWeek?: string;
  xpByDay: Record<string, number>;
}

/** A week's board by its Monday key (the `lastLeagueWeek` format), or null when it isn't known (offline, guest). */
export type BoardFor = (week: string) => BoardRow[] | null;

/**
 * Settles every week that ended since `lastLeagueWeek`, in order. Rules:
 * - top PROMOTE move up a tier, bottom DEMOTE move down, only on boards big enough for a zone (see `zoneFor`);
 * - a week counts only if its board is known and you are on it with XP (you weren't entered otherwise: the tier stays);
 * - an old save without the fields simply starts this week in its tier (no result screen).
 * `result` is the latest counted week, with `fromTier` = the tier before all of it and the net outcome.
 * `top3` counts the settled weeks finished in the top 3 (for the "Prvak" achievement), only on boards of 4 or more.
 */
export function settleLeague(s: LeagueState, now: Date, boardFor: BoardFor, me: { id: string; name: string }): { leagueTier: number; lastLeagueWeek: string; result: LeagueWeekResult | null; top3: number } {
  const current = weekKey(now);
  const start = clampTier(s.leagueTier);
  // first run, or the clock went backwards: nothing to settle
  if (!s.lastLeagueWeek || s.lastLeagueWeek >= current) return { leagueTier: start, lastLeagueWeek: s.lastLeagueWeek && s.lastLeagueWeek > current ? s.lastLeagueWeek : current, result: null, top3: 0 };
  let tier = start;
  let top3 = 0;
  let last: Pick<LeagueWeekResult, 'week' | 'rank' | 'size' | 'xp'> | null = null;
  // only the last ~year of skipped weeks is walked
  let w = s.lastLeagueWeek;
  if (addDays(w, 7 * 60) < current) w = addDays(current, -7 * 60);
  for (; w < current; w = addDays(w, 7)) {
    const board = boardFor(w);
    const mine = board?.find((r) => r.userId === me.id);
    if (!board || !mine) continue;
    const xp = Math.max(mine.xp, userWeekXp(s.xpByDay, weekEnd(w)));
    if (xp <= 0) continue;
    const rows = standings(board, { ...me, xp });
    const rank = rows.findIndex((r) => r.isYou) + 1;
    const zone = zoneFor(rank, rows.length, tier);
    tier = clampTier(tier + (zone === 'up' ? 1 : zone === 'down' ? -1 : 0));
    if (rank <= 3 && rows.length >= 4) top3++;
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
export function leagueNudge(weekXpBefore: number, weekXpAfter: number, board: BoardRow[], me: { id: string; name: string }): LeagueNudge | null {
  if (weekXpAfter <= weekXpBefore) return null;
  // alone on the board: nobody to pass
  if (!board.some((r) => r.userId !== me.id)) return null;
  const before = standings(board, { ...me, xp: weekXpBefore });
  const rows = standings(board, { ...me, xp: weekXpAfter });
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

export interface Pace {
  /** This week's XP so far. */
  now: number;
  /** Last week's XP up to and including the same weekday. */
  then: number;
  /** Last week's full total. */
  total: number;
}

/** You against yourself last week, up to the same weekday. Null when last week was empty: nothing to race. */
export function weekPace(xpByDay: Record<string, number>, now: Date): Pace | null {
  const start = addDays(dayKey(weekStart(now)), -7);
  const today = addDays(dayKey(now), -7);
  let then = 0;
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i);
    const xp = xpByDay[day] ?? 0;
    total += xp;
    if (day <= today) then += xp;
  }
  return total > 0 ? { now: userWeekXp(xpByDay, now), then, total } : null;
}

/** Up to `n` rows centred on you, for the interstitial. */
export function rowsAround(rows: Competitor[], n = 3): Competitor[] {
  const i = rows.findIndex((r) => r.isYou);
  const from = Math.max(0, Math.min(rows.length - n, i - Math.floor(n / 2)));
  return rows.slice(from, from + n);
}
