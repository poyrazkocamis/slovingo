import { motion } from 'motion/react';
import { GlossText } from './Gloss';
import { useGame } from '../store/game';
import { dayKey } from '../lib/date';
import { streakStatus } from '../lib/streak';
import { reminderLine } from '../lib/reminders';
import { Zlatko } from '../characters/Zlatko';
import { CloseIcon } from './icons';
import s from './ReminderBanner.module.css';

export interface WelcomeBack {
  lost: boolean;
  usedFreezes: number;
  prevStreak: number;
}

/** In-app reminder in Zlatko's voice, shown on the map when today's lesson isn't done. */
export function ReminderBanner({ welcome, onDismiss }: { welcome: WelcomeBack | null; onDismiss: () => void }) {
  const streak = useGame((g) => g.streak);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const status = streakStatus(streak, dayKey());

  let text: string | null = null;
  let state: 'worried' | 'sleeping' | 'happy' | 'idle' = 'worried';
  if (welcome?.usedFreezes) {
    text = `Phew! A streak freeze covered ${welcome.usedFreezes === 1 ? 'the day' : `${welcome.usedFreezes} days`} you missed. Your ${streak.count}‑day streak is safe.`;
    state = 'happy';
  } else if (welcome?.lost && welcome.prevStreak > 1 && streak.count === 0) {
    text = `I fell asleep waiting... your ${welcome.prevStreak}-day streak ended. Let's start a new one today!`;
    state = 'sleeping';
  } else if (status === 'at-risk') {
    text = reminderLine();
  } else if (status === 'new') {
    text = '{Živjo|Hi}! I’m Zlatko. Tap the glowing star to start your first lesson.';
    state = 'idle';
  }
  if (!text) return null;

  return (
    <motion.div className={s.wrap} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}>
      <div className={s.mascot}>
        <Zlatko state={state} size={74} cosmetic={cosmetic} />
      </div>
      <p className={s.text}>
        <GlossText text={text} />
      </p>
      <button
        className={s.close}
        aria-label="Dismiss"
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
      >
        <CloseIcon size={16} />
      </button>
    </motion.div>
  );
}
