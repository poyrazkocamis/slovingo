import { AnimatePresence, motion } from 'motion/react';
import s from './ProgressBar.module.css';

interface Props {
  value: number; // 0..1
  color?: 'soca' | 'gold' | 'alpine' | 'ember';
  height?: number;
  glint?: boolean;
  /** Change this to fire a ring burst at the fill's leading edge (e.g. on each correct answer). */
  pulse?: number;
}

const COLORS = {
  soca: ['var(--soca)', 'var(--soca-light)'],
  gold: ['var(--gold)', 'var(--gold-light)'],
  alpine: ['var(--alpine)', 'var(--alpine-light)'],
  ember: ['var(--ember)', 'var(--ember-light)'],
};

/** Chunky progress bar; the fill springs with a little overshoot and its colour can change role (combo, mistakes). */
export function ProgressBar({ value, color = 'alpine', height = 16, glint = true, pulse }: Props) {
  const v = Math.max(0, Math.min(1, value));
  const [base, hi] = COLORS[color];
  return (
    <div className={s.wrap} style={{ height }}>
      <div className={s.track}>
        <motion.div
          className={s.fill}
          initial={false}
          animate={{ width: `${Math.max(v * 100, v > 0 ? 8 : 0)}%`, backgroundColor: base }}
          transition={{ width: { type: 'spring', stiffness: 260, damping: 16 }, backgroundColor: { duration: 0.35 } }}
        >
          {glint && <motion.span className={s.glint} initial={false} animate={{ backgroundColor: hi }} />}
        </motion.div>
      </div>
      {/* ring burst lives outside the clipped track so it can spill over */}
      <AnimatePresence>
        {pulse ? (
          <motion.span
            key={pulse}
            className={s.ring}
            style={{ left: `calc(${Math.max(v * 100, 8)}% - ${height / 2}px)`, width: height * 1.6, height: height * 1.6, borderColor: base }}
            initial={{ scale: 0.3, opacity: 0.9 }}
            animate={{ scale: 1.9, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut', delay: 0.15 }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
