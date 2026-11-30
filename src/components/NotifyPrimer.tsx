import { motion } from 'motion/react';
import { useGame } from '../store/game';
import { notifySupport, requestNotifications } from '../lib/reminders';
import { sfx } from '../lib/sound';
import { Zlatko } from '../characters/Zlatko';
import { MASCOT_NAME } from '../characters/names';
import { Button } from './ui/Button';
import s from './NotifyPrimer.module.css';

/** Show once, after the first finished lesson, only where the browser can still ask (permission "default"). */
export function shouldPrimeNotifications(g: { notifyPrimed: boolean; notifications: boolean; lessons: Record<string, unknown> }) {
  return !g.notifyPrimed && !g.notifications && Object.keys(g.lessons).length > 0 && notifySupport() === 'default';
}

function Bell() {
  return (
    <svg width="64" height="70" viewBox="0 0 64 70" aria-hidden>
      <circle cx="32" cy="8" r="6" fill="#c48d10" />
      <path d="M32 10c-13 0-20 10-20 24v12l-6 8h52l-6-8V34c0-14-7-24-20-24Z" fill="#f2bc2c" />
      <path d="M32 10c9 1 14 10 14 24v12l6 8h6l-6-8V34c0-14-7-24-20-24Z" fill="#d9a218" />
      <rect x="6" y="52" width="52" height="7" rx="3.5" fill="#d9a218" />
      <circle cx="32" cy="63" r="6" fill="#c48d10" />
    </svg>
  );
}

export function NotifyPrimer() {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const setPrimed = useGame((g) => g.setNotifyPrimed);
  const setNotifications = useGame((g) => g.setNotifications);

  const allow = async () => {
    sfx.tap();
    setPrimed();
    const res = await requestNotifications();
    if (res === 'granted') setNotifications(true);
  };
  const later = () => {
    sfx.tap();
    setPrimed();
  };

  return (
    <motion.div className={s.backdrop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className={s.card} role="dialog" aria-labelledby="np-title" initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 24 }}>
        <div className={s.art}>
          <Zlatko state="talking" size={120} cosmetic={cosmetic} />
          <motion.div className={s.bell} style={{ originX: 0.5, originY: 0.1 }} animate={{ rotate: [0, 18, -16, 12, -8, 0] }} transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 1.2 }}>
            <Bell />
          </motion.div>
        </div>
        <h2 id="np-title" className={s.title}>
          Stay on track
        </h2>
        <p className={s.text}>{MASCOT_NAME} will give you one friendly nudge in the evening if you haven't practised yet. No spam, promise.</p>
        <Button block onClick={allow}>
          Turn on reminders
        </Button>
        <button className={s.later} onClick={later}>
          Not now
        </button>
      </motion.div>
    </motion.div>
  );
}
