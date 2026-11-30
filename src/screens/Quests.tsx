import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { useGame } from '../store/game';
import { dayKey } from '../lib/date';
import { daysLeftInMonth, emptyStats, monthBadgeId, monthCount, monthKey, MONTH_TARGET, questProgress, questsFor } from '../lib/quests';
import { sfx } from '../lib/sound';
import { TopBar } from '../components/ui/TopBar';
import { BottomNav } from '../components/ui/BottomNav';
import { Button } from '../components/ui/Button';
import { BottomSheet } from '../components/Sheets';
import { MonthCard, QuestList } from '../components/Quests';
import { Medallion, MONTH_MEDALS, monthName } from '../components/Medallion';
import { Zlatko } from '../characters/Zlatko';
import s from './Quests.module.css';

interface Props {
  onStreak?: () => void;
  onHearts?: () => void;
  onXp?: () => void;
}

const INTRO_KEY = 'slovingo-month-intro';
function introSeen(month: string) {
  try {
    return localStorage.getItem(INTRO_KEY) === month;
  } catch {
    return true;
  }
}
function markIntro(month: string) {
  try {
    localStorage.setItem(INTRO_KEY, month);
  } catch {
    /* private mode: the intro may show again, that's fine */
  }
}

function hoursLeftToday(now: Date) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 3_600_000));
}

/** Quests tab: this month's challenge, today's three quests with their chests, and the year's medallions. */
export default function Quests({ onStreak, onHearts, onXp }: Props) {
  const now = useMemo(() => new Date(), []);
  const today = dayKey(now);
  const month = monthKey(now);
  const dailyGoal = useGame((g) => g.dailyGoal);
  const dayStats = useGame((g) => g.dayStats);
  const monthQuests = useGame((g) => g.monthQuests);
  const badges = useGame((g) => g.badges);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const stats = dayStats.day === today ? dayStats : emptyStats(today);
  const quests = questsFor(today, dailyGoal);
  const count = monthCount(monthQuests, month);
  const earned = new Set((badges ?? []).map((b) => b.id));
  const year = now.getFullYear();
  const [sheet, setSheet] = useState<string | null>(() => (introSeen(month) ? null : 'intro'));
  const doneToday = quests.filter((q) => questProgress(q, stats) >= q.target).length;
  const hours = hoursLeftToday(now);

  const close = () => {
    if (sheet === 'intro') markIntro(month);
    setSheet(null);
  };

  return (
    <div className="screen">
      <TopBar onStreak={onStreak} onHearts={onHearts} onXp={onXp} />
      <div className={`scroll ${s.wrap}`}>
        <MonthCard month={month} before={count} after={count} daysLeft={daysLeftInMonth(now)} delay={0} onMedal={() => (sfx.tap(), setSheet(month))} />

        <div className={s.head}>
          <h2 className={s.h2}>Daily quests</h2>
          <span className={s.timer}>
            {doneToday === 3 ? 'All done · new ones' : 'New quests'} in {hours} h
          </span>
        </div>
        <QuestList rows={quests.map((q) => ({ quest: q, before: questProgress(q, stats), after: questProgress(q, stats) }))} start={0} stagger={0} />
        <p className={s.hint}>Each quest pays a chest: wood, silver or gold. Every quest also counts toward the {monthName(month)} challenge.</p>

        <div className={s.head}>
          <h2 className={s.h2}>Medallions {year}</h2>
          <span className={s.timer}>{[...earned].filter((id) => id.startsWith(`month-${year}-`)).length} / 12</span>
        </div>
        <div className={s.grid} data-testid="medal-grid">
          {MONTH_MEDALS.map((m, i) => {
            const key = `${year}-${String(i + 1).padStart(2, '0')}`;
            const got = earned.has(monthBadgeId(key));
            const current = key === month;
            return (
              <button key={key} className={`${s.cell} ${current ? s.current : ''}`} onClick={() => (sfx.tap(), setSheet(key))} data-earned={got || undefined}>
                <Medallion month={i} size={72} muted={!got} />
                <b>{m.name}</b>
                <span>{got || !current ? (!got && key < month && monthCount(monthQuests, key) ? `${monthName(key).slice(0, 3)} · ${monthCount(monthQuests, key)} / ${MONTH_TARGET}` : monthName(key)) : `${Math.min(count, MONTH_TARGET)} / ${MONTH_TARGET}`}</span>
              </button>
            );
          })}
        </div>
      </div>
      <BottomNav active="quests" />

      <AnimatePresence>
        {sheet && (
          <BottomSheet key="medal" onClose={close} tone={MONTH_MEDALS[Number((sheet === 'intro' ? month : sheet).slice(5, 7)) - 1].face}>
            <MedalSheet month={sheet === 'intro' ? month : sheet} current={month} count={count} earned={earned.has(monthBadgeId(sheet === 'intro' ? month : sheet))} intro={sheet === 'intro'} cosmetic={cosmetic} onClose={close} />
          </BottomSheet>
        )}
      </AnimatePresence>
    </div>
  );
}

function MedalSheet({ month, current, count, earned, intro, cosmetic, onClose }: { month: string; current: string; count: number; earned: boolean; intro: boolean; cosmetic: string; onClose: () => void }) {
  const i = Number(month.slice(5, 7)) - 1;
  const m = MONTH_MEDALS[i];
  const name = monthName(month);
  const line = earned
    ? `You earned it in ${name}. Lepo!`
    : month === current
      ? `Complete ${MONTH_TARGET} quests in ${name} to collect the ${m.name} medallion. ${Math.max(0, MONTH_TARGET - count)} to go!`
      : month < current
        ? `This month is over. Each month brings a new medallion to chase!`
        : `Opens in ${name}.`;
  return (
    <div className={s.sheet} data-testid="medal-sheet">
      <motion.div initial={{ scale: 0.5, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }}>
        <Medallion month={i} size={150} muted={!earned && month !== current} />
      </motion.div>
      <p className={s.sheetKicker}>{intro ? `${name} challenge` : name}</p>
      <h2 className={s.sheetTitle}>{m.name}</h2>
      <p className={s.sheetNote}>{m.note}</p>
      <div className={s.sheetSay}>
        <Zlatko state={earned ? 'celebrate' : 'talking'} size={64} cosmetic={cosmetic} />
        <p>{line}</p>
      </div>
      <Button block onClick={onClose}>
        {intro ? "Let's go!" : 'Got it'}
      </Button>
    </div>
  );
}
