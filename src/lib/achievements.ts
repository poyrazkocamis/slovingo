/**
 * Achievements: five counters that step up through levels (Profile tiles). Each level has a clear threshold;
 * the tile shows the current level and the progress to the next. Values are read straight from the save, so
 * nothing extra has to be kept except the league top-3 count (`leagueTop3`).
 * Names are short Slovenian words (verified: false, listed in content/REVIEW.md); the English line explains them.
 */
export type AchievementId = 'ogenj' | 'modrec' | 'besednjak' | 'legenda' | 'prvak';

export interface AchievementDef {
  id: AchievementId;
  /** Slovenian name on the tile. */
  name: string;
  /** English meaning of the name. */
  meaning: string;
  /** What the next level asks for, e.g. "Reach a 14-day streak". */
  goal: (target: number) => string;
  /** Thresholds for levels 1, 2, 3 … (ascending). */
  levels: number[];
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'ogenj', name: 'Ogenj', meaning: 'Fire', goal: (n) => `Reach a ${n}-day streak`, levels: [3, 7, 14, 30, 50, 100, 200, 365] },
  { id: 'modrec', name: 'Modrec', meaning: 'Sage', goal: (n) => `Earn ${n} XP in total`, levels: [100, 250, 500, 1000, 2000, 4000, 7500, 12500, 20000] },
  { id: 'besednjak', name: 'Besednjak', meaning: 'Word list', goal: (n) => `Learn ${n} words`, levels: [10, 25, 50, 100, 150, 250, 400] },
  { id: 'legenda', name: 'Legenda', meaning: 'Legend', goal: (n) => `Make ${n} lesson${n === 1 ? '' : 's'} Legendary`, levels: [1, 3, 5, 10, 20, 35] },
  { id: 'prvak', name: 'Prvak', meaning: 'Champion', goal: (n) => `Finish in a league's top 3 ${n === 1 ? 'once' : `${n} times`}`, levels: [1, 3, 5, 10, 20] },
];

export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])) as Record<AchievementId, AchievementDef>;

/** The parts of the save the counters read. */
export interface AchievementSource {
  streak: { best: number; count: number };
  xpTotal: number;
  srs: Record<string, unknown>;
  legendaryCount?: number;
  leagueTop3?: number;
}

export function achievementValue(id: AchievementId, s: AchievementSource): number {
  switch (id) {
    case 'ogenj':
      return Math.max(s.streak.best, s.streak.count);
    case 'modrec':
      return s.xpTotal;
    case 'besednjak':
      return Object.keys(s.srs).length;
    case 'legenda':
      return s.legendaryCount ?? 0;
    case 'prvak':
      return s.leagueTop3 ?? 0;
  }
}

export interface AchievementLevel {
  /** Levels reached (0 = not yet). */
  level: number;
  /** Threshold of the next level; null at the top. */
  next: number | null;
  /** Threshold of the current level (0 before level 1). */
  floor: number;
  /** 0–1 from the current level's threshold to the next (1 at the top). */
  progress: number;
  max: boolean;
}

export function levelOf(levels: number[], value: number): AchievementLevel {
  const level = levels.filter((t) => value >= t).length;
  const next = level < levels.length ? levels[level] : null;
  const floor = level ? levels[level - 1] : 0;
  const progress = next === null ? 1 : Math.max(0, Math.min(1, (value - floor) / (next - floor)));
  return { level, next, floor, progress, max: next === null };
}

export function achievementLevel(id: AchievementId, s: AchievementSource): AchievementLevel & { value: number } {
  const value = achievementValue(id, s);
  return { ...levelOf(ACHIEVEMENT_BY_ID[id].levels, value), value };
}

/** Every achievement whose level went up between two snapshots of the save, with the new level. */
export function levelUps(before: AchievementSource, after: AchievementSource): { id: AchievementId; level: number }[] {
  return ACHIEVEMENTS.flatMap((a) => {
    const b = achievementLevel(a.id, before).level;
    const n = achievementLevel(a.id, after).level;
    return n > b ? [{ id: a.id, level: n }] : [];
  });
}
