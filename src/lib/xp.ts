/**
 * XP rules. Kept pure so they're easy to test and tweak.
 * Rebalanced 2026-12-16 (XP came too easily: a lesson paid ~50): a normal lesson now pays about 10–17,
 * so the daily goals (10 / 20 / 30 / 50) mean roughly 1 / 2 / 3 / 5 lessons.
 */

export const XP = {
  lessonBase: 6,
  practiceBase: 3,
  answersPerXp: 3, // 1 XP for every 3 correct answers
  perfectBonus: 3,
  comboStep: 5, // +1 XP for every 5 answers in a row
  maxComboBonus: 3,
} as const;

export interface LessonOutcome {
  correct: number;
  total: number;
  mistakes: number;
  maxCombo: number;
  practice?: boolean;
  boost?: boolean; // double XP boost from a chest
}

export interface XpBreakdown {
  base: number;
  answers: number;
  combo: number;
  perfect: number;
  boostMultiplier: number;
  total: number;
}

export function lessonXp(o: LessonOutcome): XpBreakdown {
  const base = o.practice ? XP.practiceBase : XP.lessonBase;
  const answers = Math.floor(o.correct / XP.answersPerXp);
  const combo = Math.min(XP.maxComboBonus, Math.floor(Math.max(0, o.maxCombo) / XP.comboStep));
  const perfect = o.mistakes === 0 && o.total > 0 ? XP.perfectBonus : 0;
  const boostMultiplier = o.boost ? 2 : 1;
  const total = (base + answers + combo + perfect) * boostMultiplier;
  return { base, answers, combo, perfect, boostMultiplier, total };
}

/** Legendary replay: a fixed reward, half of it banked at the halfway checkpoint. */
export const LEGENDARY = { total: 20, checkpoint: 10 } as const;

/** Passing a unit skip test ("Jump here?") pays a fixed reward. */
export const SKIP_XP = 15;

/** XP for a Legendary run: the full reward on a pass, the banked half on a fail after the checkpoint. */
export function legendaryXp(passed: boolean): XpBreakdown {
  const total = passed ? LEGENDARY.total : LEGENDARY.checkpoint;
  return { base: total, answers: 0, combo: 0, perfect: 0, boostMultiplier: 1, total };
}

/** Level n needs 60 * n * (n + 1) / 2 total XP (60, 180, 360, 600 ...). */
export function levelFor(xp: number): { level: number; into: number; needed: number } {
  let level = 1;
  let floor = 0;
  for (;;) {
    const next = floor + 60 * level;
    if (xp < next) return { level, into: xp - floor, needed: next - floor };
    floor = next;
    level++;
  }
}

export const DAILY_GOALS = [
  { xp: 10, label: 'Casual', note: '1 lesson a day' },
  { xp: 20, label: 'Regular', note: '2 lessons a day' },
  { xp: 30, label: 'Serious', note: '3 lessons a day' },
  { xp: 50, label: 'Intense', note: 'Erasmus prep mode' },
] as const;

/** Version of these rules a save was made under (saves without it predate the 2026-12-16 rebalance). */
export const XP_RULES = 2;
/** Old daily goals (20/40/60/100) → the same choice under the new rules. */
const OLD_GOALS: Record<number, number> = { 20: 10, 40: 20, 60: 30, 100: 50 };
export const migrateGoal = (goal: number) => OLD_GOALS[goal] ?? goal;
