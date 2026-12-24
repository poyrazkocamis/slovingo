import { addDays, daysBetween } from './date';

export interface Streak {
  count: number;
  best: number;
  lastDay: string | null; // last day a lesson was completed (or a freeze covered)
  frozenDays: string[]; // days saved by a streak freeze (shown on calendar)
}

export const emptyStreak = (): Streak => ({ count: 0, best: 0, lastDay: null, frozenDays: [] });

export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100];

/**
 * Called on app open. If days were missed, spend freezes to cover them;
 * if there aren't enough freezes the streak resets.
 */
export function reconcileStreak(s: Streak, freezes: number, today: string): { streak: Streak; freezes: number; usedFreezes: number; lost: boolean } {
  if (!s.lastDay || s.count === 0) return { streak: s, freezes, usedFreezes: 0, lost: false };
  const gap = daysBetween(s.lastDay, today);
  if (gap <= 1) return { streak: s, freezes, usedFreezes: 0, lost: false };
  const missed = gap - 1;
  if (freezes >= missed) {
    const covered: string[] = [];
    for (let i = 1; i <= missed; i++) covered.push(addDays(s.lastDay, i));
    return {
      streak: { ...s, lastDay: addDays(today, -1), frozenDays: [...s.frozenDays, ...covered].slice(-60) },
      freezes: freezes - missed,
      usedFreezes: missed,
      lost: false,
    };
  }
  return { streak: { ...s, count: 0 }, freezes, usedFreezes: 0, lost: true };
}

/** Record a completed lesson today. Returns the new streak and whether it grew. */
export function recordActivity(s: Streak, today: string): { streak: Streak; extended: boolean; milestone: number | null } {
  // "today" can even be behind the last day: flying west across midnight must not cost a streak
  if (s.lastDay !== null && s.lastDay >= today) return { streak: s, extended: false, milestone: null };
  const continues = s.lastDay !== null && daysBetween(s.lastDay, today) === 1;
  const count = continues ? s.count + 1 : 1;
  const streak: Streak = { ...s, count, best: Math.max(s.best, count), lastDay: today };
  return { streak, extended: true, milestone: STREAK_MILESTONES.includes(count) ? count : null };
}

export type StreakStatus = 'done' | 'at-risk' | 'away' | 'new';

export function streakStatus(s: Streak, today: string): StreakStatus {
  if (!s.lastDay) return 'new';
  const gap = daysBetween(s.lastDay, today);
  if (gap <= 0) return 'done';
  if (gap === 1) return 'at-risk';
  return 'away';
}
