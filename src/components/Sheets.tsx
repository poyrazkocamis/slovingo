import { motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useGame } from '../store/game';
import { addDays, dayKey, weekStart } from '../lib/date';
import { streakStatus, STREAK_MILESTONES } from '../lib/streak';
import { msUntilNextHeart, MAX_HEARTS } from '../lib/hearts';
import { DAILY_GOALS } from '../lib/xp';
import { Zlatko } from '../characters/Zlatko';
import { Button } from './ui/Button';
import { InviteButton } from './InviteButton';
import { FlameIcon, HeartIcon, SnowflakeIcon, CheckIcon, ChestIcon } from './icons';
import { GoalRing } from './ui/TopBar';
import { navigate } from '../lib/router';
import { sfx } from '../lib/sound';
import s from './Sheets.module.css';

export function BottomSheet({ children, onClose, tone = '#fff' }: { children: ReactNode; onClose: () => void; tone?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // a real dialog: focus moves in, Escape closes it, and focus goes back where it was
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div className={s.overlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div ref={ref} role="dialog" aria-modal="true" tabIndex={-1} className={s.sheet} style={{ background: tone }} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 34 }} onClick={(e) => e.stopPropagation()}>
        <div className={s.handle} />
        {children}
      </motion.div>
    </motion.div>
  );
}

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function StreakSheet({ onClose }: { onClose: () => void }) {
  const streak = useGame((g) => g.streak);
  const freezes = useGame((g) => g.freezes);
  const xpByDay = useGame((g) => g.xpByDay);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const today = dayKey();
  const status = streakStatus(streak, today);
  const start = dayKey(weekStart());
  const next = STREAK_MILESTONES.find((m) => m > streak.count) ?? null;
  const zstate = status === 'done' ? (STREAK_MILESTONES.includes(streak.count) ? 'celebrate' : 'happy') : status === 'at-risk' ? 'worried' : status === 'away' ? 'sleeping' : 'idle';
  const msg =
    status === 'done'
      ? "You've practised today. The flame is safe!"
      : status === 'at-risk'
        ? 'Do a lesson today to keep your streak alive!'
        : status === 'away'
          ? 'Zlatko dozed off waiting. Start a fresh streak today!'
          : 'Finish your first lesson to light the flame.';

  return (
    <BottomSheet onClose={onClose}>
      <div className={s.streakHead}>
        <div>
          <div className={s.bigNum} style={{ color: status === 'done' ? 'var(--ember)' : 'var(--ink-faint)' }}>
            {streak.count}
          </div>
          <div className={s.bigLabel}>day streak</div>
        </div>
        <motion.div animate={status === 'done' ? { scale: [1, 1.08, 1] } : {}} transition={{ duration: 1.2, repeat: Infinity }}>
          <FlameIcon size={86} muted={status !== 'done'} />
        </motion.div>
      </div>
      <div className={s.zrow}>
        <Zlatko state={zstate} size={84} cosmetic={cosmetic} />
        <p className={s.zsay}>{msg}</p>
      </div>
      <div className={s.week}>
        {DOW.map((d, i) => {
          const key = addDays(start, i);
          const done = (xpByDay[key] ?? 0) > 0;
          const frozen = streak.frozenDays.includes(key);
          const isToday = key === today;
          return (
            <div key={key} className={s.day}>
              <span className={`${s.dow} ${isToday ? s.today : ''}`}>{d}</span>
              <span className={`${s.dot} ${done ? s.dotDone : frozen ? s.dotFrozen : ''}`}>{done ? <CheckIcon size={16} color="#fff" /> : frozen ? <SnowflakeIcon size={20} /> : null}</span>
            </div>
          );
        })}
      </div>
      <div className={s.cards}>
        <div className={s.mini}>
          <SnowflakeIcon size={30} />
          <div>
            <b>
              {freezes} streak freeze{freezes === 1 ? '' : 's'}
            </b>
            <span>Covers a missed day automatically. Find more in chests.</span>
          </div>
        </div>
        <div className={s.mini}>
          <FlameIcon size={30} />
          <div>
            <b>Best: {streak.best} days</b>
            <span>{next ? `Next milestone: ${next} days earns a golden chest.` : 'Legendary streak!'}</span>
          </div>
        </div>
      </div>
      {status !== 'done' ? (
        <Button block onClick={() => (onClose(), navigate('/'))}>
          Practise now
        </Button>
      ) : (
        <div className={streak.count >= 3 ? s.two : undefined}>
          {streak.count >= 3 && <InviteButton label="Share" text={`${streak.count} days in a row learning Slovenian with Slovingo. Can you beat that?`} />}
          <Button block onClick={onClose}>
            Nice!
          </Button>
        </div>
      )}
    </BottomSheet>
  );
}

export function GoalSheet({ onClose }: { onClose: () => void }) {
  const goal = useGame((g) => g.dailyGoal);
  const setGoal = useGame((g) => g.setDailyGoal);
  const xp = useGame((g) => g.xpByDay[dayKey()] ?? 0);
  const boost = useGame((g) => g.boostLessons);
  return (
    <BottomSheet onClose={onClose}>
      <div className={s.goalHead}>
        <GoalRing value={xp / goal} size={92} />
        <div>
          <div className={s.bigNum} style={{ color: 'var(--gold-shadow)', fontSize: 38 }}>
            {xp} / {goal} XP
          </div>
          <div className={s.bigLabel}>{xp >= goal ? 'Daily goal reached!' : 'Daily goal'}</div>
          <div className={s.goalChest}>
            <ChestIcon size={20} /> Reach it for a chest
          </div>
        </div>
      </div>
      {boost > 0 && <div className={s.boost}>2× XP boost active for {boost} more lesson{boost === 1 ? '' : 's'}</div>}
      <p className={s.sectionLabel}>Change your goal</p>
      <div className={s.goals}>
        {DAILY_GOALS.map((g) => (
          <button
            key={g.xp}
            className={`${s.goalOpt} ${g.xp === goal ? s.goalOn : ''}`}
            onClick={() => {
              sfx.select();
              setGoal(g.xp);
            }}
          >
            <b>{g.label}</b>
            <span>{g.xp} XP · {g.note}</span>
          </button>
        ))}
      </div>
      <Button block onClick={onClose}>
        Done
      </Button>
    </BottomSheet>
  );
}

export function HeartsSheet({ onClose }: { onClose: () => void }) {
  const hearts = useGame((g) => g.hearts);
  const updatedAt = useGame((g) => g.heartsUpdatedAt);
  const sync = useGame((g) => g.syncHearts);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
      sync();
    }, 1000);
    return () => clearInterval(id);
  }, [sync]);
  const ms = msUntilNextHeart({ hearts, updatedAt }, now);
  const mm = ms !== null ? Math.floor(ms / 60000) : 0;
  const ss = ms !== null ? Math.floor((ms % 60000) / 1000) : 0;
  return (
    <BottomSheet onClose={onClose}>
      <h2 className={s.title}>Hearts</h2>
      <div className={s.hearts}>
        {Array.from({ length: MAX_HEARTS }).map((_, i) => (
          <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.06, type: 'spring', stiffness: 500, damping: 14 }}>
            <HeartIcon size={48} muted={i >= hearts} />
          </motion.span>
        ))}
      </div>
      <p className={s.center}>
        {hearts >= MAX_HEARTS ? (
          "You're full of hearts. Mistakes are how you learn, so go make some!"
        ) : (
          <>
            Next heart in{' '}
            <b>
              {mm}:{String(ss).padStart(2, '0')}
            </b>
            . Hearts also refill completely every morning.
          </>
        )}
      </p>
      {hearts < MAX_HEARTS && (
        <Button block variant="sea" onClick={() => (onClose(), navigate('/practice'))}>
          Practise to earn a heart
        </Button>
      )}
      <Button block variant={hearts < MAX_HEARTS ? 'ghost' : 'primary'} onClick={onClose}>
        Close
      </Button>
    </BottomSheet>
  );
}
