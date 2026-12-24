import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { dayKey, daysBetween } from '../lib/date';
import { settleLeague, type BoardFor, type LeagueWeekResult } from '../lib/league';
import { emptyStreak, reconcileStreak, recordActivity, type Streak } from '../lib/streak';
import { currentHearts, gainHearts, loseHeart, MAX_HEARTS } from '../lib/hearts';
import { legendaryXp, lessonXp, levelFor, migrateGoal, SKIP_XP, XP_RULES, type XpBreakdown } from '../lib/xp';
import { skipPlan } from '../engine/progress';
import { LESSON_BY_ID } from '../content/units';
import { newCard, review, type SrsCard } from '../lib/srs';
import { DEFAULT_COSMETIC, rollChest, type ChestReward, type ChestTier, type PendingChest } from '../lib/rewards';
import { setMuted } from '../lib/sound';
import { mergeBest, isNewBest, rushXp, type RushBest, type RushResult } from '../lib/rush';
import { addMonthQuests, addSession, allDone, emptyStats, monthBadgeId, monthCount, monthKey, newlyDone, questProgress, questsFor, type DayStats, type MonthQuests, type Quest } from '../lib/quests';
import { levelUps, type AchievementId } from '../lib/achievements';

/** An earned badge (monthly medallions: 'month-YYYY-MM'), with the day it was earned. */
export interface Badge {
  id: string;
  at: string;
}

export interface LessonRecord {
  completions: number;
  bestAccuracy: number;
  perfect: boolean;
  lastAt: string;
  /** Passed the Legendary replay (one heart, no hints). Optional: older saves don't have it. */
  legendary?: boolean;
  /** Marked done by passing a unit skip test, never played. Counts as finished for unlocking; playing it later drops the flag. Optional: older saves don't have it. */
  skipped?: boolean;
  /** Rounds played on this node (LESSON_ROUNDS to finish it). Missing on older saves: those count as finished. */
  rounds?: number;
}

/** How a passed unit skip test went (the player's tallies). */
export interface SkipTestResult {
  correct: number;
  mistakes: number;
  maxCombo: number;
  wordResults: Record<string, 'again' | 'hard' | 'good'>;
}

export interface LessonResultInput {
  lessonId: string | null; // null for practice
  correct: number;
  total: number;
  mistakes: number;
  maxCombo: number;
  words: string[]; // word ids taught/practised
  wordResults: Record<string, 'again' | 'hard' | 'good'>;
  /** A Legendary run: fixed XP (see legendaryXp), `banked` XP was already added at the halfway checkpoint. */
  legendary?: { passed: boolean; banked: number };
  /** A fixed XP reward (Word rush): no answer/combo/perfect maths, never boosted. */
  fixedXp?: number;
  /** A unit skip test: not practice (no practice count, no heart refill). */
  skipTest?: boolean;
  /** The Daily refresh set: the first one finished each day marks refreshDone[today] and grants a wood chest. */
  refresh?: boolean;
}

export interface AdventureResult {
  id: string;
  stars: number;
  xp: number;
  replies: number;
  firstTime: number;
  offs: number;
  words: string[];
}

export interface LessonSummary {
  xp: XpBreakdown;
  quests: { quest: Quest; before: number; after: number }[];
  questsCompletedNow: boolean;
  firstStreakDay: boolean; // streak went 0 → 1 (offer a streak goal)
  streakExtended: boolean;
  streakMilestone: number | null;
  streak: number;
  goalReachedNow: boolean;
  levelUp: number | null;
  newChests: PendingChest[];
  /** This month's challenge: quests counted before and after this session. */
  month: { month: string; before: number; after: number };
  /** The monthly medallion this session earned ('month-YYYY-MM'), else null. */
  monthBadge: string | null;
  /** Achievements that reached a new level in this session. */
  achievementUps: { id: AchievementId; level: number }[];
}

export interface GameState {
  onboarded: boolean;
  /** What Zlatko calls the learner (asked in onboarding, editable in Profile). Empty = not set. */
  name: string;
  dailyGoal: number;
  muted: boolean;
  notifications: boolean;
  /** The friendly 'Stay on track' screen before the browser's notification prompt has been shown. */
  notifyPrimed: boolean;
  xpTotal: number;
  xpByDay: Record<string, number>;
  streak: Streak;
  freezes: number;
  hearts: number;
  heartsUpdatedAt: number;
  lessons: Record<string, LessonRecord>;
  chests: PendingChest[];
  claimedChests: string[]; // ids of map/milestone chests ever granted
  cosmeticsOwned: string[];
  cosmeticEquipped: string;
  boostLessons: number;
  srs: Record<string, SrsCard>;
  seenTips: string[];
  lastOpen: number;
  practiceCount: number;
  dayStats: DayStats;
  streakGoal: number | null;
  /** Lessons made Legendary (distinct), for later achievements. Optional for older saves. */
  legendaryCount?: number;
  /** Best Word rush game (rounds cleared, then matches; best combo kept separately). Optional for older saves. */
  rushBest?: RushBest;
  /** Local days (dayKey) the Daily refresh was finished on; only the last two weeks are kept. Optional for older saves. */
  refreshDone?: Record<string, true>;
  /** Best stars per adventure scene (1–3). Optional for older saves. */
  adventureStars?: Record<string, number>;
  /** Sentence builder: when each pattern was last practised (ms), so sessions rotate through them. Optional for older saves. */
  patternsDone?: Record<string, number>;
  /** League tier index on the ladder (0 = Pohorje … 3 = Zlatorog). Optional for older saves (= 0). */
  leagueTier?: number;
  /** Monday dayKey of the league week last settled. Optional for older saves (set on first open, no result). */
  lastLeagueWeek?: string;
  /** A week-end result waiting to be shown (survives closing the app). Optional for older saves. */
  leagueResult?: LeagueWeekResult | null;
  /** Daily quests finished per month ('YYYY-MM' → count) for the monthly challenge. Optional for older saves. */
  monthQuests?: MonthQuests;
  /** Badges earned (monthly medallions). Optional for older saves. */
  badges?: Badge[];
  /** League weeks finished in the top 3 (Prvak achievement). Optional for older saves (counts from now on). */
  leagueTop3?: number;

  // actions
  hydrateDay: () => { usedFreezes: number; lost: boolean; daysAway: number };
  setOnboarded: (goal: number) => void;
  setDailyGoal: (goal: number) => void;
  setName: (name: string) => void;
  toggleMute: () => void;
  setNotifications: (on: boolean) => void;
  setNotifyPrimed: () => void;
  syncHearts: () => number;
  spendHeart: () => number;
  completeLesson: (r: LessonResultInput) => LessonSummary;
  /** Legendary halfway checkpoint: the XP is added right away so it's kept even if the run fails later. */
  bankXp: (amount: number) => void;
  /** Word rush finished: saves the best, and pays XP for cleared rounds through the normal lesson path. */
  finishRush: (r: RushResult) => { summary: LessonSummary | null; newBest: boolean; prevBest?: RushBest };
  /**
   * Unit skip test passed: every lesson before the unit is marked done (`skipped`), their words go into SRS,
   * the chests behind them close, and SKIP_XP is paid through the normal lesson path. Null if the unit isn't on offer.
   * (A failed test calls nothing: the learner loses nothing.)
   */
  passSkipTest: (unitId: string, r: SkipTestResult) => LessonSummary | null;
  /** An adventure scene is finished: best stars are kept, the fixed XP and the learn list go through the normal lesson path. */
  finishAdventure: (r: AdventureResult) => { summary: LessonSummary; prevStars: number };
  grantChest: (id: string, source: string, tier: ChestTier) => boolean;
  openChest: (id: string) => ChestReward | null;
  equip: (id: string) => void;
  markTipSeen: (id: string) => void;
  setStreakGoal: (days: number) => void;
  /**
   * Settles league weeks that ended, against the real boards (fetched by `src/cloud`); a counted week leaves
   * `leagueResult` to show. Guests have no boards, so their weeks are never settled (no fake results).
   */
  settleLeagueWeek: (boardFor: BoardFor, me: { id: string; name: string }) => LeagueWeekResult | null;
  /** Replaces the whole save with one downloaded from the cloud (older saves get today's defaults for missing fields). */
  loadSave: (data: Partial<SaveData>) => void;
  dismissLeagueResult: () => void;
  resetAll: () => void;
}

const initial = () => ({
  onboarded: false,
  name: '',
  dailyGoal: 10,
  /** XP rules this save follows (see XP_RULES); older saves get their daily goal scaled down once. */
  xpRules: XP_RULES,
  muted: false,
  notifications: false,
  notifyPrimed: false,
  xpTotal: 0,
  xpByDay: {} as Record<string, number>,
  streak: emptyStreak(),
  freezes: 1,
  hearts: MAX_HEARTS,
  heartsUpdatedAt: Date.now(),
  lessons: {} as Record<string, LessonRecord>,
  chests: [] as PendingChest[],
  claimedChests: [] as string[],
  cosmeticsOwned: [DEFAULT_COSMETIC],
  cosmeticEquipped: DEFAULT_COSMETIC,
  boostLessons: 0,
  srs: {} as Record<string, SrsCard>,
  seenTips: [] as string[],
  lastOpen: Date.now(),
  practiceCount: 0,
  dayStats: emptyStats(''),
  streakGoal: null as number | null,
  legendaryCount: 0,
  rushBest: undefined as RushBest | undefined,
  refreshDone: {} as Record<string, true>,
  adventureStars: {} as Record<string, number>,
  patternsDone: {} as Record<string, number>,
  leagueTier: 0,
  lastLeagueWeek: undefined as string | undefined,
  leagueResult: null as LeagueWeekResult | null,
  monthQuests: {} as MonthQuests,
  badges: [] as Badge[],
  leagueTop3: 0,
});

/** Brings a save made under older XP rules up to date (local saves and cloud saves alike). */
export function upgradeSave<T extends Partial<{ xpRules: number; dailyGoal: number }>>(data: T): T {
  if ((data.xpRules ?? 1) >= XP_RULES) return data;
  return { ...data, xpRules: XP_RULES, ...(typeof data.dailyGoal === 'number' ? { dailyGoal: migrateGoal(data.dailyGoal) } : {}) };
}

/** The persisted part of the store: every field, no actions. This JSON is also the cloud save. */
export type SaveData = ReturnType<typeof initial>;
const SAVE_KEYS = new Set(Object.keys(initial()));
export function saveData(s: GameState): SaveData {
  return Object.fromEntries(Object.entries(s).filter(([k, v]) => typeof v !== 'function' && SAVE_KEYS.has(k))) as SaveData;
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...initial(),

      hydrateDay() {
        const s = get();
        const today = dayKey();
        const res = reconcileStreak(s.streak, s.freezes, today);
        const daysAway = Math.floor((Date.now() - s.lastOpen) / 86_400_000);
        set({ streak: res.streak, freezes: res.freezes, lastOpen: Date.now() });
        get().syncHearts();
        return { usedFreezes: res.usedFreezes, lost: res.lost, daysAway };
      },

      setOnboarded(goal) {
        set({ onboarded: true, dailyGoal: goal });
      },
      setDailyGoal(goal) {
        set({ dailyGoal: goal });
      },
      setName(name) {
        set({ name: name.trim().slice(0, 24) });
      },
      toggleMute() {
        const m = !get().muted;
        setMuted(m);
        set({ muted: m });
      },
      setNotifications(on) {
        set({ notifications: on });
      },
      setNotifyPrimed() {
        set({ notifyPrimed: true });
      },

      syncHearts() {
        const h = currentHearts({ hearts: get().hearts, updatedAt: get().heartsUpdatedAt }, Date.now());
        set({ hearts: h.hearts, heartsUpdatedAt: h.updatedAt });
        return h.hearts;
      },
      spendHeart() {
        const h = loseHeart({ hearts: get().hearts, updatedAt: get().heartsUpdatedAt }, Date.now());
        set({ hearts: h.hearts, heartsUpdatedAt: h.updatedAt });
        return h.hearts;
      },

      completeLesson(r) {
        const s = get();
        const achBefore = { streak: s.streak, xpTotal: s.xpTotal, srs: s.srs, legendaryCount: s.legendaryCount, leagueTop3: s.leagueTop3 };
        const now = new Date();
        const today = dayKey(now);
        const practice = r.lessonId === null && !r.skipTest;
        const leg = r.legendary;
        // Legendary pays a fixed reward and leaves an XP boost for normal lessons.
        const fixed = r.fixedXp;
        const boost = !leg && fixed === undefined && s.boostLessons > 0;
        const xp = leg ? legendaryXp(leg.passed) : fixed !== undefined ? { base: fixed, answers: 0, combo: 0, perfect: 0, boostMultiplier: 1, total: fixed } : lessonXp({ correct: r.correct, total: r.total, mistakes: r.mistakes, maxCombo: r.maxCombo, practice, boost });
        // XP banked at a Legendary checkpoint is already in the totals: count it in this session, add only the rest.
        const banked = Math.min(leg?.banked ?? 0, xp.total);
        const added = xp.total - banked;

        const beforeToday = Math.max(0, (s.xpByDay[today] ?? 0) - banked);
        const afterToday = beforeToday + xp.total;
        // the first session of the day that ends at or over the goal (chest XP may already have carried the day past it)
        const goalReachedNow = afterToday >= s.dailyGoal && !s.claimedChests.includes(`goal-${today}`);

        const lvlBefore = levelFor(s.xpTotal - banked).level;
        const lvlAfter = levelFor(s.xpTotal + added).level;

        const st = recordActivity(s.streak, today);

        // Daily quests
        const quests = questsFor(today, s.dailyGoal);
        const statsBefore = s.dayStats.day === today ? s.dayStats : emptyStats(today);
        const statsAfter = addSession(statsBefore, today, { xp: xp.total, perfect: r.mistakes === 0, maxCombo: r.maxCombo });
        const questsCompletedNow = !allDone(quests, statsBefore) && allDone(quests, statsAfter);
        // a quest counts once a day, even if a higher daily goal moved its target after it was done
        const doneNow = newlyDone(quests, statsBefore, statsAfter).filter((q) => !s.claimedChests.includes(`quest-${q.id}`));
        const month = monthKey(today);
        const monthBefore = monthCount(s.monthQuests, month);
        const mq = addMonthQuests(s.monthQuests, today, doneNow.length);
        const monthBadge = mq.reached && !(s.badges ?? []).some((b) => b.id === monthBadgeId(mq.reached!)) ? monthBadgeId(mq.reached) : null;

        // SRS: introduce new words, grade practised ones
        const srs = { ...s.srs };
        for (const w of r.words) {
          const card = srs[w] ?? newCard(now);
          const outcome = r.wordResults[w] ?? 'good';
          srs[w] = review(card, outcome, now);
        }

        const lessons = { ...s.lessons };
        let legendaryCount = s.legendaryCount ?? 0;
        if (r.lessonId && leg) {
          // a failed run leaves the record alone; a pass makes the node Legendary (it was flawless, so perfect too)
          const prev = lessons[r.lessonId];
          if (leg.passed) {
            if (!prev?.legendary) legendaryCount++;
            lessons[r.lessonId] = {
              completions: (prev?.completions ?? 0) + 1,
              bestAccuracy: 1,
              perfect: true,
              lastAt: now.toISOString(),
              legendary: true,
            };
          }
        } else if (r.lessonId) {
          const prev = lessons[r.lessonId];
          const acc = r.total ? r.correct / Math.max(1, r.correct + r.mistakes) : 1;
          lessons[r.lessonId] = {
            completions: (prev?.completions ?? 0) + 1,
            bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, acc),
            perfect: (prev?.perfect ?? false) || r.mistakes === 0,
            lastAt: now.toISOString(),
            // a first play starts the count; an older or skipped record stays finished (no count)
            ...(!prev ? { rounds: 1 } : prev.rounds !== undefined && !prev.skipped ? { rounds: prev.rounds + 1 } : {}),
          };
        }

        set({
          xpTotal: s.xpTotal + added,
          xpByDay: { ...s.xpByDay, [today]: afterToday },
          streak: st.streak,
          lessons,
          legendaryCount,
          srs,
          boostLessons: boost ? s.boostLessons - 1 : leg || fixed !== undefined ? s.boostLessons : 0,
          practiceCount: s.practiceCount + (practice ? 1 : 0),
          dayStats: statsAfter,
          monthQuests: mq.monthQuests,
          ...(monthBadge ? { badges: [...(s.badges ?? []), { id: monthBadge, at: today }] } : {}),
        });

        // Practising refills a heart (forgiving hearts)
        if (practice) {
          const h = gainHearts({ hearts: get().hearts, updatedAt: get().heartsUpdatedAt }, 1, Date.now());
          set({ hearts: h.hearts, heartsUpdatedAt: h.updatedAt });
        }

        const newChests: PendingChest[] = [];
        if (goalReachedNow && get().grantChest(`goal-${today}`, 'Daily goal reached', 'wood')) newChests.push(get().chests.at(-1)!);
        // one chest per finished quest, its tier set by the quest (wood / silver / gold)
        for (const q of doneNow) if (get().grantChest(`quest-${q.id}`, `Quest: ${q.label}`, q.tier)) newChests.push(get().chests.at(-1)!);
        // Daily refresh: the first finish of the day pays a bonus wood chest
        if (r.refresh && !get().refreshDone?.[today]) {
          const keep = Object.fromEntries(Object.entries(get().refreshDone ?? {}).filter(([d]) => daysBetween(d, today) < 14));
          set({ refreshDone: { ...keep, [today]: true } });
          if (get().grantChest(`refresh-${today}`, 'Daily refresh', 'wood')) newChests.push(get().chests.at(-1)!);
        }
        if (st.milestone && get().grantChest(`streak-${st.milestone}`, `${st.milestone}-day streak`, 'gold')) newChests.push(get().chests.at(-1)!);

        return {
          xp,
          quests: quests.map((q) => ({ quest: q, before: questProgress(q, statsBefore), after: questProgress(q, statsAfter) })),
          questsCompletedNow,
          firstStreakDay: st.extended && st.streak.count === 1,
          streakExtended: st.extended,
          streakMilestone: st.milestone,
          streak: st.streak.count,
          goalReachedNow,
          levelUp: lvlAfter > lvlBefore ? lvlAfter : null,
          newChests,
          month: { month, before: monthBefore, after: monthCount(mq.monthQuests, month) },
          monthBadge,
          achievementUps: levelUps(achBefore, get()),
        };
      },

      bankXp(amount) {
        const s = get();
        const today = dayKey();
        set({ xpTotal: s.xpTotal + amount, xpByDay: { ...s.xpByDay, [today]: (s.xpByDay[today] ?? 0) + amount } });
      },

      finishRush(res) {
        const prevBest = get().rushBest;
        const newBest = isNewBest(prevBest, res);
        set({ rushBest: mergeBest(prevBest, res) });
        const xp = rushXp(res.roundsCleared);
        // nothing cleared = nothing earned (like a Legendary fail before the checkpoint): no XP, streak or quests
        const summary = xp > 0 ? get().completeLesson({ lessonId: null, correct: res.matches, total: res.matches + res.misses, mistakes: res.misses, maxCombo: res.bestCombo, words: [], wordResults: {}, fixedXp: xp }) : null;
        return { summary, newBest, prevBest };
      },

      finishAdventure(res) {
        const prevStars = get().adventureStars?.[res.id] ?? 0;
        set({ adventureStars: { ...(get().adventureStars ?? {}), [res.id]: Math.max(prevStars, res.stars) } });
        const summary = get().completeLesson({
          lessonId: res.id,
          correct: res.firstTime,
          total: res.replies,
          mistakes: res.offs,
          maxCombo: 0,
          words: res.words,
          wordResults: {},
          fixedXp: res.xp,
        });
        return { summary, prevStars };
      },

      passSkipTest(unitId, res) {
        const s = get();
        const plan = skipPlan(s, unitId);
        if (!plan) return null;
        const now = new Date().toISOString();
        const lessons = { ...s.lessons };
        for (const id of plan.lessonIds) lessons[id] = { completions: 0, bestAccuracy: 0, perfect: false, lastAt: now, skipped: true };
        set({ lessons, claimedChests: [...s.claimedChests, ...plan.chestIds] });
        // the skipped lessons' words join the review deck (graded by the test where it asked about them)
        const words = Array.from(new Set(plan.lessonIds.flatMap((id) => LESSON_BY_ID[id]?.newWords ?? [])));
        const wordResults = Object.fromEntries(Object.entries(res.wordResults).filter(([id]) => words.includes(id)));
        return get().completeLesson({ lessonId: null, skipTest: true, correct: res.correct, total: res.correct + res.mistakes, mistakes: res.mistakes, maxCombo: res.maxCombo, words, wordResults, fixedXp: SKIP_XP });
      },

      grantChest(id, source, tier) {
        if (get().claimedChests.includes(id)) return false;
        set((s) => ({ claimedChests: [...s.claimedChests, id], chests: [...s.chests, { id, source, tier }] }));
        return true;
      },

      openChest(id) {
        const s = get();
        const chest = s.chests.find((c) => c.id === id);
        if (!chest) return null;
        const reward = rollChest(chest.tier, s.cosmeticsOwned);
        const chests = s.chests.filter((c) => c.id !== id);
        const today = dayKey();
        switch (reward.kind) {
          case 'xp':
            set({ chests, xpTotal: s.xpTotal + reward.amount, xpByDay: { ...s.xpByDay, [today]: (s.xpByDay[today] ?? 0) + reward.amount } });
            break;
          case 'freeze':
            set({ chests, freezes: s.freezes + reward.amount });
            break;
          case 'boost':
            set({ chests, boostLessons: s.boostLessons + reward.lessons });
            break;
          case 'cosmetic':
            set({ chests, cosmeticsOwned: [...s.cosmeticsOwned, reward.id], cosmeticEquipped: reward.id });
            break;
        }
        return reward;
      },

      equip(id) {
        if (get().cosmeticsOwned.includes(id)) set({ cosmeticEquipped: id });
      },
      setStreakGoal(days) {
        set({ streakGoal: days });
      },
      settleLeagueWeek(boardFor, me) {
        const s = get();
        const r = settleLeague(s, new Date(), boardFor, me);
        if (r.leagueTier === s.leagueTier && r.lastLeagueWeek === s.lastLeagueWeek && !r.result && !r.top3) return null;
        // a newer result replaces an unseen older one (its tier change is already in leagueTier)
        set({ leagueTier: r.leagueTier, lastLeagueWeek: r.lastLeagueWeek, leagueTop3: (s.leagueTop3 ?? 0) + r.top3, ...(r.result ? { leagueResult: r.result } : {}) });
        return r.result;
      },
      dismissLeagueResult() {
        set({ leagueResult: null });
      },
      markTipSeen(id) {
        if (!get().seenTips.includes(id)) set((s) => ({ seenTips: [...s.seenTips, id] }));
      },
      resetAll() {
        set({ ...initial() });
      },
      loadSave(data) {
        const clean = Object.fromEntries(Object.entries(data ?? {}).filter(([k]) => SAVE_KEYS.has(k)));
        set({ ...initial(), ...upgradeSave(clean) });
        setMuted(get().muted);
      },
    }),
    {
      name: 'slovingo-save-v1',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      // v0 → v1: the XP rebalance (daily goals 20/40/60/100 became 10/20/30/50)
      migrate: (persisted) => upgradeSave((persisted ?? {}) as Partial<SaveData>) as unknown as GameState,
      partialize: (s) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        return saveData(s);
      },
      onRehydrateStorage: () => (state) => {
        if (state) setMuted(state.muted);
      },
    },
  ),
);

export const todayXp = (s: GameState) => s.xpByDay[dayKey()] ?? 0;
