import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { LessonSummary } from '../store/game';
import { useGame } from '../store/game';
import { Zlatko } from '../characters/Zlatko';
import { Button } from '../components/ui/Button';
import { Confetti } from '../components/Confetti';
import { ChestModal } from '../components/ChestModal';
import { FlameIcon, TargetIcon, XpIcon, ChestIcon } from '../components/icons';
import { sfx } from '../lib/sound';
import { dayKey } from '../lib/date';
import { LegendarySlide } from './Legendary';
import { SkipSlide } from './SkipTest';
import { LeagueNudgeSlide } from './LeagueNudge';
import { clampTier, leagueNudge, userWeekXp } from '../lib/league';
import { currentBoard, useAccount } from '../cloud/account';
import type { Unit } from '../content/types';
import { MonthCard, QuestList } from '../components/Quests';
import { Medallion, MONTH_MEDALS, monthIndex, monthName } from '../components/Medallion';
import { AchievementTile } from '../components/Achievements';
import { ACHIEVEMENT_BY_ID } from '../lib/achievements';
import { daysLeftInMonth } from '../lib/quests';
import s from './Results.module.css';

export function useCountUp(target: number, duration = 1200, delay = 300, tick = true) {
  const [v, setV] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    let raf = 0;
    const startAt = performance.now() + delay;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - startAt) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(target * eased);
      if (val !== last.current) {
        last.current = val;
        if (tick && val % 2 === 0) sfx.tick();
      }
      setV(val);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay, tick]);
  return v;
}

/** Odometer-style number: each digit is a column of 0–9 that rolls into place. */
export function Odometer({ value, delay = 0, suffix = '' }: { value: number; delay?: number; suffix?: string }) {
  const digits = String(Math.max(0, Math.round(value))).split('').map(Number);
  return (
    <span className={s.odo} aria-label={`${value}${suffix}`}>
      {digits.map((d, i) => (
        <span key={digits.length - i} className={s.odoCol}>
          <motion.span
            className={s.odoStrip}
            initial={{ y: '0em' }}
            animate={{ y: `${-d * 1.15}em` }}
            transition={{ type: 'spring', stiffness: 70, damping: 14, delay: delay + (digits.length - i) * 0.12 }}
          >
            {Array.from({ length: 10 }, (_, k) => (
              <span key={k}>{k}</span>
            ))}
          </motion.span>
        </span>
      ))}
      {suffix && <span>{suffix}</span>}
    </span>
  );
}

const accuracyWord = (a: number) => (a >= 1 ? 'Perfect!' : a >= 0.9 ? 'Amazing!' : a >= 0.75 ? 'Great!' : a >= 0.5 ? 'Good' : 'Keep going');

interface Props {
  summary: LessonSummary;
  accuracy: number;
  maxCombo: number;
  practice: boolean;
  newWords?: number;
  /** Overrides for stories and podcasts. */
  heading?: string;
  message?: string;
  /** A passed Legendary run: the first slide is the dark-gold finish. */
  legendary?: { lessonTitle?: string };
  /** A passed unit skip test: the first slide is "You unlocked …!". */
  skipTest?: Unit;
  /** Skip the results slide (the caller showed its own, e.g. Word rush): only streak, goal, quests and chests. */
  extrasOnly?: boolean;
  /** An extra outlined button on the results slide (radio: "View transcript"). */
  secondary?: { label: string; onClick: () => void };
  onDone: () => void;
}

type Slide = 'results' | 'league' | 'streak' | 'goal' | 'quests' | 'month' | 'achieve';

export function Results({ summary, accuracy, maxCombo, practice, newWords = 0, heading, message, legendary, skipTest, extrasOnly, secondary, onDone }: Props) {
  const streakGoal = useGame((g) => g.streakGoal);
  // league interstitial: only when this session's XP moved you up a row, or the next row is within reach
  const [nudge] = useState(() => {
    const g = useGame.getState();
    const now = new Date();
    const after = userWeekXp(g.xpByDay, now);
    const tier = clampTier(g.leagueTier);
    // real board only: guests (and anyone without this week's board cached) get no league slide
    const { userId, nickname } = useAccount.getState();
    const board = userId && nickname ? currentBoard(now) : null;
    return { tier, n: summary.xp.total > 0 && board && userId && nickname ? leagueNudge(after - summary.xp.total, after, board, { id: userId, name: nickname }) : null };
  });
  const [slides] = useState<Slide[]>(() => {
    const out: Slide[] = extrasOnly ? [] : ['results'];
    if (nudge.n) out.push('league');
    if (summary.streakExtended) out.push('streak');
    if (summary.firstStreakDay && !useGame.getState().streakGoal) out.push('goal');
    if (summary.quests.some((q) => q.after > q.before)) out.push('quests');
    // the monthly challenge right after the daily quests, when a quest finished in this session
    if (summary.month && summary.month.after > summary.month.before) out.push('month');
    if (summary.achievementUps?.length) out.push('achieve');
    return out;
  });
  const [idx, setIdx] = useState(0);
  const [chestQueue, setChestQueue] = useState(summary.newChests.map((c) => c.id));
  // extras only with nothing but a chest: open it straight away rather than showing an empty slide
  const [openId, setOpenId] = useState<string | null>(() => (extrasOnly && !slides.length ? (summary.newChests[0]?.id ?? null) : null));
  const slide = slides[idx];
  // nothing left to show (extras only): straight on
  const nothing = !slides.length && !chestQueue.length && !openId;
  useEffect(() => {
    if (nothing) onDone();
  }, [nothing, onDone]);
  if (nothing) return null;
  const last = idx >= slides.length - 1;
  const dark = !!legendary && slide === 'results';

  const advance = () => {
    sfx.tap();
    if (!last) setIdx(idx + 1);
    else onDone();
  };

  return (
    <div className={`${s.wrap} ${dark ? s.dark : ''}`}>
      <AnimatePresence mode="wait">
        <motion.div key={slide} className={s.slide} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }}>
          {slide === 'results' && legendary && <LegendarySlide xp={summary.xp.total} lessonTitle={legendary.lessonTitle} />}
          {slide === 'results' && skipTest && <SkipSlide unit={skipTest} xp={summary.xp.total} />}
          {slide === 'results' && !legendary && !skipTest && <ResultsSlide summary={summary} accuracy={accuracy} maxCombo={maxCombo} practice={practice} newWords={newWords} heading={heading} message={message} />}
          {slide === 'league' && nudge.n && <LeagueNudgeSlide nudge={nudge.n} tier={nudge.tier} />}
          {slide === 'streak' && <StreakSlide count={summary.streak} milestone={summary.streakMilestone} goal={streakGoal} />}
          {slide === 'goal' && <GoalSlide />}
          {slide === 'quests' && <QuestsSlide summary={summary} />}
          {slide === 'month' && <MonthSlide summary={summary} />}
          {slide === 'achieve' && <AchieveSlide ups={summary.achievementUps} />}
        </motion.div>
      </AnimatePresence>

      <div className={s.actions}>
        {secondary && slide === 'results' && (
          <Button block variant="white" className={s.secondary} onClick={secondary.onClick}>
            {secondary.label}
          </Button>
        )}
        {last && chestQueue.length > 0 ? (
          <Button block variant="gold" icon={<ChestIcon size={24} />} onClick={() => setOpenId(chestQueue[0])}>
            Open chest{chestQueue.length > 1 ? ` (${chestQueue.length})` : ''}
          </Button>
        ) : slide === 'goal' && !streakGoal ? (
          <Button block disabled>
            Pick a goal
          </Button>
        ) : (
          <Button block variant={dark ? 'gold' : 'primary'} onClick={advance}>
            {slide === 'goal' ? 'I can do it!' : 'Continue'}
          </Button>
        )}
      </div>

      <AnimatePresence>
        {openId && (
          <ChestModal
            chestId={openId}
            onClose={() => {
              setChestQueue((q) => q.filter((id) => id !== openId));
              setOpenId(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ───────────── slide 1: results ───────────── */

function ResultsSlide({ summary, accuracy, maxCombo, practice, newWords, heading, message }: { summary: LessonSummary; accuracy: number; maxCombo: number; practice: boolean; newWords: number; heading?: string; message?: string }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const perfect = summary.xp.perfect > 0;
  useEffect(() => {
    sfx.complete();
    if (summary.levelUp) setTimeout(() => sfx.levelUp(), 1900);
  }, [summary.levelUp]);

  const title = heading ?? (practice ? 'Practice done!' : perfect ? 'Perfect lesson!' : 'Lesson complete!');
  const chips = [
    // the in-lesson cheer is skipped when the streak lands on the last exercise, so the best run is told here
    maxCombo >= 5 ? `${maxCombo} in a row` : null,
    summary.xp.combo ? `+${summary.xp.combo} combo bonus` : null,
    summary.xp.perfect ? `+${summary.xp.perfect} perfect` : null,
    summary.xp.boostMultiplier > 1 ? '2× XP boost' : null,
  ].filter(Boolean) as string[];

  return (
    <>
      <Confetti count={56} originY={0.25} />
      <div className={s.top}>
        {/* camera-zoom entrance: Zlatko bursts in close-up over speed lines, then settles */}
        <div className={s.hero}>
          <motion.svg className={s.speed} viewBox="-100 -100 200 200" initial={{ opacity: 1, scale: 1.4 }} animate={{ opacity: 0, scale: 0.6 }} transition={{ duration: 0.7, delay: 0.25, ease: 'easeIn' }} aria-hidden>
            <circle r="100" fill="var(--soca-mist)" />
            {Array.from({ length: 18 }, (_, i) => (
              <rect key={i} x="30" y="-3" width="70" height="6" rx="3" fill="var(--soca-light)" transform={`rotate(${i * 20})`} />
            ))}
          </motion.svg>
          <motion.div initial={{ scale: 2.6, y: 60, rotate: -8 }} animate={{ scale: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 140, damping: 13, delay: 0.1 }}>
            <Zlatko state="celebrate" size={170} cosmetic={cosmetic} />
          </motion.div>
        </div>
        <motion.h1 className={s.title} initial={{ opacity: 0, y: 20, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.55, type: 'spring', stiffness: 300, damping: 16 }}>
          {title}
        </motion.h1>
        <motion.p className={s.subtitle} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.75 }}>
          {message ?? (practice ? 'Your words are stronger, and you won back a heart.' : newWords ? `You learned ${newWords} new word${newWords === 1 ? '' : 's'}. They're now in your review deck.` : 'Great practice. Every repeat makes it stick.')}
        </motion.p>
        {summary.levelUp && (
          <motion.div className={s.level} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.9, type: 'spring', stiffness: 400, damping: 12 }}>
            Level {summary.levelUp} reached!
          </motion.div>
        )}
      </div>

      <div className={s.stats}>
        <Stat tone="gold" label="Total XP" icon={<XpIcon size={26} />} delay={0.8}>
          <Odometer value={summary.xp.total} delay={1} />
        </Stat>
        <Stat tone="alpine" label={accuracyWord(accuracy)} icon={<TargetIcon size={26} />} delay={0.95}>
          <Odometer value={Math.round(accuracy * 100)} delay={1.15} suffix="%" />
        </Stat>
      </div>

      {chips.length > 0 && (
        <div className={s.chips}>
          {chips.map((c, i) => (
            <motion.span key={c} className={s.chip} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.8 + i * 0.15 }}>
              {c}
            </motion.span>
          ))}
        </div>
      )}
    </>
  );
}

function Stat({ tone, label, icon, children, delay }: { tone: string; label: string; icon: React.ReactNode; children: React.ReactNode; delay: number }) {
  return (
    <motion.div className={`${s.stat} ${s[tone]}`} initial={{ opacity: 0, y: 30, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay, type: 'spring', stiffness: 300, damping: 18 }}>
      <span className={s.statLabel}>{label}</span>
      <span className={s.statValue}>
        {icon}
        {children}
      </span>
    </motion.div>
  );
}

/* ───────────── slide 2: streak ignition ───────────── */

function StreakSlide({ count, milestone, goal }: { count: number; milestone: number | null; goal: number | null }) {
  const xpByDay = useGame((g) => g.xpByDay);
  const frozen = useGame((g) => g.streak.frozenDays);
  // phases: 0 grey flame + old number → 1 squash into a gold blob → 2 burst into flame, number flips
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const a = setTimeout(() => setPhase(1), 650);
    const b = setTimeout(() => {
      setPhase(2);
      sfx.levelUp();
    }, 950);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  // Like Duolingo: today plus the next 4 days, so the strip points at what comes next.
  const days = Array.from({ length: 5 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const k = dayKey(d);
    return { k, label: d.toLocaleDateString('en', { weekday: 'short' }).slice(0, 2), on: i === 0 && (xpByDay[k] ?? 0) > 0, frozen: frozen.includes(k), today: i === 0 };
  });

  return (
    <div className={s.streakSlide}>
      <div className={s.flameStage}>
        <motion.div
          animate={phase === 0 ? { scale: 1, scaleY: 1 } : phase === 1 ? { scaleX: 1.45, scaleY: 0.35, y: 30 } : { scaleX: [0.8, 1.15, 1], scaleY: [1.5, 0.9, 1], y: 0 }}
          transition={phase === 1 ? { duration: 0.25, ease: 'easeIn' } : { duration: 0.5, ease: 'easeOut' }}
          style={{ originY: 1 }}
        >
          <FlameIcon size={130} muted={phase === 0} />
        </motion.div>
        {phase === 2 &&
          Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2;
            return (
              <motion.span
                key={i}
                className={s.spark}
                initial={{ x: 0, y: 20, opacity: 1, scale: 1 }}
                animate={{ x: Math.cos(a) * 110, y: Math.sin(a) * 90 - 10, opacity: 0, scale: 0.4 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            );
          })}
      </div>
      <motion.div className={`${s.streakNum} ${phase === 2 ? s.lit : ''}`} key={phase === 2 ? 'new' : 'old'} initial={phase === 2 ? { scale: 1.6 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 12 }}>
        {phase === 2 ? count : count - 1}
      </motion.div>
      <p className={`${s.streakLabel} ${phase === 2 ? s.lit : ''}`}>day streak</p>
      <motion.div className={s.week} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }}>
        <div className={s.weekRow}>
          {days.map((d) => (
            <div key={d.k} className={s.day}>
              <span className={`${s.dayLabel} ${d.today ? s.lit : ''}`}>{d.label}</span>
              <span className={`${s.dayDot} ${d.on ? s.dayOn : d.frozen ? s.dayFrozen : ''}`} />
            </div>
          ))}
        </div>
        <p className={s.weekNote}>
          {milestone ? `${milestone} days! A milestone! Zlatko is proud.` : goal ? `${Math.max(0, goal - count)} more day${goal - count === 1 ? '' : 's'} to your ${goal}-day goal.` : "Practise each day so your streak won't reset!"}
        </p>
      </motion.div>
    </div>
  );
}

/* ───────────── slide 3: streak goal (once) ───────────── */

const GOALS = [
  [7, 'Good'],
  [14, 'Great'],
  [30, 'Incredible'],
  [50, 'Unstoppable'],
] as const;

function GoalSlide() {
  const goal = useGame((g) => g.streakGoal);
  const setGoal = useGame((g) => g.setStreakGoal);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  return (
    <div className={s.goalSlide}>
      <div className={s.goalHead}>
        <Zlatko state="talking" size={110} cosmetic={cosmetic} />
        <div className={s.goalBubble}>Let's make it a habit. Pick a streak goal!</div>
      </div>
      <div className={s.goalList}>
        {GOALS.map(([d, word]) => (
          <button
            key={d}
            className={`${s.goalOpt} ${goal === d ? s.goalSel : ''}`}
            onClick={() => {
              sfx.select();
              setGoal(d);
            }}
          >
            <b>{d} day streak</b>
            <span>{word}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ───────────── slide 4: daily quests ───────────── */

function QuestsSlide({ summary }: { summary: LessonSummary }) {
  const all = summary.quests.every((q) => q.after >= q.quest.target);
  const won = summary.newChests.filter((c) => c.id.startsWith('quest-'));
  const tiers = won.map((c) => c.tier);
  return (
    <div className={s.questSlide}>
      <h2 className={s.questTitle}>{all ? 'All daily quests done!' : 'Daily quests'}</h2>
      <QuestList rows={summary.quests} />
      {won.length > 0 && (
        <p className={s.questNote}>
          You earned {won.length === 1 ? `a ${tiers[0]} chest` : `${won.length} chests (${tiers.join(', ')})`}!
        </p>
      )}
    </div>
  );
}

/* ───────────── slide 5: monthly challenge ───────────── */

function MonthSlide({ summary }: { summary: LessonSummary }) {
  const { month, before, after } = summary.month;
  const earned = !!summary.monthBadge;
  const m = MONTH_MEDALS[monthIndex(month)];
  useEffect(() => {
    if (earned) {
      const t = setTimeout(() => sfx.levelUp(), 1300);
      return () => clearTimeout(t);
    }
  }, [earned]);
  return (
    <div className={s.questSlide}>
      {earned && <Confetti count={60} originY={0.3} />}
      {earned ? (
        <div className={s.medalHero}>
          <motion.div initial={{ scale: 0.2, rotate: -30, y: 40 }} animate={{ scale: 1, rotate: 0, y: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 11, delay: 1.1 }}>
            <Medallion month={monthIndex(month)} size={170} />
          </motion.div>
          <h2 className={s.questTitle}>{m.name} medallion!</h2>
          <p className={s.medalNote}>You finished 20 quests in {monthName(month)}. It's on your Profile now.</p>
        </div>
      ) : (
        <h2 className={s.questTitle}>{monthName(month)} challenge</h2>
      )}
      <MonthCard month={month} before={before} after={after} daysLeft={daysLeftInMonth(new Date())} delay={0.4} hideMedal={earned} />
      {!earned && <p className={s.medalNote}>{Math.max(0, 20 - after)} more quests this month for the {m.name} medallion.</p>}
    </div>
  );
}

/* ───────────── slide 6: achievement level-ups ───────────── */

function AchieveSlide({ ups }: { ups: LessonSummary['achievementUps'] }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  useEffect(() => {
    const t = setTimeout(() => sfx.levelUp(), 400);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={s.questSlide}>
      <div className={s.medalHero}>
        <Zlatko state="celebrate" size={150} cosmetic={cosmetic} />
      </div>
      <h2 className={s.questTitle}>{ups.length === 1 ? 'Achievement up!' : 'Achievements up!'}</h2>
      <div className={s.achieveList}>
        {ups.map((u, i) => {
          const a = ACHIEVEMENT_BY_ID[u.id];
          return (
            <motion.div key={u.id} className={s.achieveRow} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.2 }}>
              <AchievementTile id={u.id} level={u.level} size={70} pop />
              <div>
                <b>
                  {a.name} <span>· {a.meaning}</span>
                </b>
                <em>Level {u.level} reached</em>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
