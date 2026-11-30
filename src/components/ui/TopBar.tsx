import { motion } from 'motion/react';
import { useGame } from '../../store/game';
import { dayKey } from '../../lib/date';
import { FlameIcon, HeartIcon, XpIcon } from '../icons';
import { sfx } from '../../lib/sound';
import s from './TopBar.module.css';

export function SloFlag({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.75} viewBox="0 0 32 24" aria-hidden>
      <defs>
        <clipPath id="flagclip">
          <rect width="32" height="24" rx="6" />
        </clipPath>
      </defs>
      <g clipPath="url(#flagclip)">
        <rect width="32" height="8" fill="#fff" />
        <rect y="8" width="32" height="8" fill="#3a8ef0" />
        <rect y="16" width="32" height="8" fill="#ff5c5c" />
        <path d="M5 13 9.5 6.5 12 10l2-2.5 3.5 5.5Z" fill="#fff" />
        <path d="M5 13h12.5v2a3 3 0 0 1-3 3h-6.5a3 3 0 0 1-3-3Z" fill="#2568c4" />
      </g>
      <rect x="1" y="1" width="30" height="22" rx="5" fill="none" stroke="rgba(23,52,61,.12)" strokeWidth="2" />
    </svg>
  );
}

interface Props {
  onStreak?: () => void;
  onHearts?: () => void;
  onXp?: () => void;
}

export function TopBar({ onStreak, onHearts, onXp }: Props) {
  const streak = useGame((g) => g.streak);
  const hearts = useGame((g) => g.hearts);
  const xpToday = useGame((g) => g.xpByDay[dayKey()] ?? 0);
  const goal = useGame((g) => g.dailyGoal);
  const doneToday = streak.lastDay === dayKey();

  const tap = (fn?: () => void) => () => {
    sfx.tap();
    fn?.();
  };

  return (
    <header className={s.bar}>
      <div className={s.flag}>
        <SloFlag size={36} />
      </div>
      <button className={s.stat} onClick={tap(onStreak)} aria-label={`Streak ${streak.count} days`}>
        <motion.span key={streak.count} initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
          <FlameIcon size={28} muted={!doneToday} />
        </motion.span>
        <span style={{ color: doneToday ? 'var(--ember)' : 'var(--ink-faint)' }}>{streak.count}</span>
      </button>
      <button className={s.stat} onClick={tap(onXp)} aria-label={`${xpToday} of ${goal} XP today`} data-goal={Math.min(1, xpToday / goal) >= 1 ? 'done' : undefined}>
        <XpIcon size={28} />
        <span style={{ color: 'var(--gold-shadow)' }}>{xpToday}</span>
      </button>
      <button className={s.stat} onClick={tap(onHearts)} aria-label={`${hearts} hearts`}>
        <HeartIcon size={28} muted={hearts === 0} />
        <span style={{ color: hearts ? 'var(--poppy)' : 'var(--ink-faint)' }}>{hearts}</span>
      </button>
    </header>
  );
}

/** XP icon wrapped in the daily-goal ring */
export function GoalRing({ value, size = 32 }: { value: number; size?: number }) {
  const v = Math.max(0, Math.min(1, value));
  const r = 14;
  const c = 2 * Math.PI * r;
  return (
    <span style={{ position: 'relative', width: size, height: size, display: 'inline-block' }}>
      <svg width={size} height={size} viewBox="0 0 32 32" style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
        <circle cx="16" cy="16" r={r} stroke="var(--line)" strokeWidth="3.5" fill="none" />
        <motion.circle
          cx="16"
          cy="16"
          r={r}
          stroke={v >= 1 ? 'var(--alpine)' : 'var(--gold)'}
          strokeWidth="3.5"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
        />
      </svg>
      <XpIcon size={Math.round(size * 0.56)} style={{ position: 'absolute', left: (size - Math.round(size * 0.56)) / 2, top: (size - Math.round(size * 0.56)) / 2 }} />
    </span>
  );
}
