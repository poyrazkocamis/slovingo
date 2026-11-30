/**
 * Daily quests: three small goals per day, picked deterministically from the date so they're stable
 * all day. Each finished quest pays its own chest: the XP goal a wood one, the easier of the other two a silver
 * one, the harder a gold one. Every finished quest also counts toward the month's challenge (MONTH_TARGET quests
 * in a calendar month earn that month's medallion).
 */
import type { ChestTier } from './rewards';

export interface DayStats {
  day: string;
  xp: number;
  lessons: number; // lessons + practice sessions finished
  perfects: number;
  bestCombo: number;
}

export type QuestKind = 'xp' | 'lessons' | 'combo' | 'perfect';

export interface Quest {
  id: string;
  kind: QuestKind;
  target: number;
  label: string;
  /** The chest this quest pays when it's done. */
  tier: ChestTier;
}

export const emptyStats = (day: string): DayStats => ({ day, xp: 0, lessons: 0, perfects: 0, bestCombo: 0 });

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** `effort` orders the two pool quests of a day: the harder one pays the gold chest. */
const POOL: (Omit<Quest, 'id' | 'tier'> & { effort: number })[] = [
  { kind: 'lessons', target: 2, label: 'Finish 2 lessons', effort: 2 },
  { kind: 'lessons', target: 3, label: 'Finish 3 lessons', effort: 4 },
  { kind: 'combo', target: 5, label: 'Get 5 in a row', effort: 1 },
  { kind: 'combo', target: 8, label: 'Get 8 in a row', effort: 3 },
  { kind: 'perfect', target: 1, label: 'Finish a lesson with no mistakes', effort: 5 },
];

export function questsFor(day: string, dailyGoal: number): Quest[] {
  const h = hash(day);
  const a = h % POOL.length;
  let b = (h >>> 8) % POOL.length;
  // never two quests of the same kind
  while (POOL[b].kind === POOL[a].kind) b = (b + 1) % POOL.length;
  const [easy, hard] = POOL[a].effort <= POOL[b].effort ? [POOL[a], POOL[b]] : [POOL[b], POOL[a]];
  const strip = ({ kind, target, label }: Omit<Quest, 'id' | 'tier'>) => ({ kind, target, label });
  const qs: Omit<Quest, 'id'>[] = [
    { kind: 'xp', target: dailyGoal, label: `Earn ${dailyGoal} XP`, tier: 'wood' },
    { ...strip(easy), tier: 'silver' },
    { ...strip(hard), tier: 'gold' },
  ];
  return qs.map((q, i) => ({ ...q, id: `${day}-${i}` }));
}

export function questProgress(q: Quest, st: DayStats): number {
  const v = { xp: st.xp, lessons: st.lessons, combo: st.bestCombo, perfect: st.perfects }[q.kind];
  return Math.min(q.target, v);
}

export const allDone = (qs: Quest[], st: DayStats) => qs.every((q) => questProgress(q, st) >= q.target);

/** The quests that went from not done to done between two stat snapshots of the same day. */
export function newlyDone(qs: Quest[], before: DayStats, after: DayStats): Quest[] {
  return qs.filter((q) => questProgress(q, before) < q.target && questProgress(q, after) >= q.target);
}

export function addSession(st: DayStats, day: string, r: { xp: number; perfect: boolean; maxCombo: number }): DayStats {
  const base = st.day === day ? st : emptyStats(day);
  return {
    day,
    xp: base.xp + r.xp,
    lessons: base.lessons + 1,
    perfects: base.perfects + (r.perfect ? 1 : 0),
    bestCombo: Math.max(base.bestCombo, r.maxCombo),
  };
}

/* ───────────── monthly challenge ───────────── */

/** Quests to finish in a calendar month for its medallion. */
export const MONTH_TARGET = 20;

/** 'YYYY-MM' of a dayKey or a Date (local calendar). */
export function monthKey(d: string | Date): string {
  if (typeof d === 'string') return d.slice(0, 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** The monthly medallion's badge id for a month key: 'month-2026-11'. */
export const monthBadgeId = (month: string) => `month-${month}`;

/** Days left in the month of `now`, today included (the last day says 1). */
export function daysLeftInMonth(now: Date): number {
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return last - now.getDate() + 1;
}

/** Quests finished per month ('YYYY-MM' → count). Only the latest 24 months are kept. */
export type MonthQuests = Record<string, number>;

/**
 * Adds `n` finished quests to the month of `day`. Returns the new map and the month whose medallion this just
 * earned (it crossed MONTH_TARGET), else null. Quests past the target still count but earn nothing more.
 */
export function addMonthQuests(mq: MonthQuests | undefined, day: string, n: number): { monthQuests: MonthQuests; reached: string | null } {
  const month = monthKey(day);
  const before = mq?.[month] ?? 0;
  const after = before + Math.max(0, n);
  const kept = Object.entries(mq ?? {})
    .filter(([m]) => m !== month)
    .sort(([x], [y]) => (x < y ? 1 : -1))
    .slice(0, 23);
  return { monthQuests: { ...Object.fromEntries(kept), [month]: after }, reached: before < MONTH_TARGET && after >= MONTH_TARGET ? month : null };
}

export const monthCount = (mq: MonthQuests | undefined, month: string) => mq?.[month] ?? 0;
