import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { create } from 'zustand';
import { navigate } from '../lib/router';
import { sfx } from '../lib/sound';
import { Zlatko } from '../characters/Zlatko';
import { useGame } from '../store/game';
import s from './LessonLaunch.module.css';

/**
 * "Let's go!" beat between the map and a lesson (~650 ms): the tapped node pops, a disc in the unit's
 * colour grows out of it to fill the screen with Zlatko jumping in, the lesson loads underneath and the
 * colour fades away. A tap skips it; with reduced motion the lesson opens straight away.
 */

/** When the cover is full and the lesson route is swapped in underneath. */
const NAV_AT = 460;

interface Launch {
  key: number;
  to: string;
  x: number; // origin, in px from the app frame's top-left
  y: number;
  color: string;
  ink: string;
  go: string;
}

const useLaunch = create<{ launch: Launch | null; set: (l: Launch | null) => void }>((set) => ({
  launch: null,
  set: (launch) => set({ launch }),
}));

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Opens a lesson route with the launch transition, starting from `from` (the map node).
 * Falls back to plain navigation when motion is reduced or there's nothing to start from.
 */
export function launchLesson(to: string, opts: { from?: Element | null; color: string; ink?: string; go?: string }) {
  const frame = document.querySelector('.app-frame');
  if (reducedMotion() || !frame || !opts.from) {
    navigate(to);
    return;
  }
  const f = frame.getBoundingClientRect();
  const r = opts.from.getBoundingClientRect();
  // the node pops (face only, so it doesn't fight the button's own tap spring)
  const face = opts.from.querySelector('[data-face]') ?? opts.from;
  face.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1.12)' }], { duration: 200, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)', fill: 'forwards' });
  sfx.whoosh();
  useLaunch.getState().set({ key: Date.now(), to, x: r.left + r.width / 2 - f.left, y: r.top + r.height / 2 - f.top, color: opts.color, ink: opts.ink ?? '#fff', go: opts.go ?? 'Let’s go!' });
}

/** Mounted once in the app frame. */
export function LessonLaunchOverlay() {
  const launch = useLaunch((l) => l.launch);
  const cosmetic = useGame((g) => g.cosmeticEquipped);

  useEffect(() => {
    if (!launch) return;
    const t1 = setTimeout(() => navigate(launch.to), NAV_AT);
    // lesson is in place: let the colour go (the exit fade below)
    const t2 = setTimeout(() => useLaunch.getState().set(null), NAV_AT + 90);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [launch]);

  const skip = () => {
    if (!launch) return;
    navigate(launch.to);
    useLaunch.getState().set(null);
  };

  // big enough to cover the frame from any origin
  const R = 1200;
  return (
    <AnimatePresence>
      {launch && (
        <motion.div
          key={launch.key}
          className={s.cover}
          style={{ background: launch.color, color: launch.ink }}
          initial={{ clipPath: `circle(0px at ${launch.x}px ${launch.y}px)` }}
          animate={{ clipPath: `circle(${R}px at ${launch.x}px ${launch.y}px)` }}
          exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeOut' } }}
          transition={{ duration: 0.42, ease: [0.55, 0, 0.35, 1], delay: 0.08 }}
          onClick={skip}
          data-testid="lesson-launch"
        >
          <motion.div initial={{ scale: 0.3, y: 60, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 1.15, opacity: 0, transition: { duration: 0.1 } }} transition={{ type: 'spring', stiffness: 520, damping: 17, delay: 0.16 }}>
            <Zlatko state="celebrate" size={150} cosmetic={cosmetic} />
          </motion.div>
          <motion.p className={s.go} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ type: 'spring', stiffness: 600, damping: 16, delay: 0.24 }}>
            {launch.go}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
