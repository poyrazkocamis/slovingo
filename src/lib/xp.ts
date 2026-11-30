/** XP rules. Kept pure so they're easy to test and tweak. */

export const XP = {
  perCorrect: 2,
  lessonBase: 10,
  practiceBase: 5,
  perfectBonus: 5,
  comboThreshold: 3, // combo bonus starts at this many in a row
  comboBonusPerStep: 1,
  maxComboBonus: 10,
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
  const answers = o.correct * XP.perCorrect;
  const combo = Math.min(XP.maxComboBonus, Math.max(0, o.maxCombo - XP.comboThreshold + 1) * XP.comboBonusPerStep);
  const perfect = o.mistakes === 0 && o.total > 0 ? XP.perfectBonus : 0;
  const boostMultiplier = o.boost ? 2 : 1;
  const total = (base + answers + combo + perfect) * boostMultiplier;
  return { base, answers, combo, perfect, boostMultiplier, total };
}

/** Legendary replay: a fixed reward, half of it banked at the halfway checkpoint. */
export const LEGENDARY = { total: 40, checkpoint: 20 } as const;

/** Passing a unit skip test ("Jump here?") pays a fixed reward. */
export const SKIP_XP = 30;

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
  { xp: 20, label: 'Casual', note: '1 lesson a day' },
  { xp: 40, label: 'Regular', note: '2 lessons a day' },
  { xp: 60, label: 'Serious', note: '3 lessons a day' },
  { xp: 100, label: 'Intense', note: 'Erasmus prep mode' },
] as const;
