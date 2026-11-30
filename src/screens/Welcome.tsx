import { motion } from 'motion/react';
import { Zlatko } from '../characters/Zlatko';
import { MASCOT_NAME } from '../characters/names';
import { Button } from '../components/ui/Button';
import { sfx } from '../lib/sound';
import { useShortScreen } from '../lib/useShortScreen';
import s from './Welcome.module.css';

const WORD = 'slovingo';

/**
 * First screen: Zlatko pops up over the Julian Alps, the wordmark drops in letter by letter, then the two choices.
 * Shown on first launch and whenever someone is signed out with no progress on this device.
 */
export default function Welcome({ onStart, onSignIn }: { onStart: () => void; onSignIn: () => void }) {
  const short = useShortScreen();
  return (
    <div className={s.wrap} data-testid="welcome">
      <div className={s.sky}>
        <svg className={s.sun} viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="50" fill="var(--soca-light)" opacity="0.35" />
          <circle cx="50" cy="50" r="34" fill="var(--soca-light)" opacity="0.45" />
        </svg>
        {/* drifting clouds: same rounded geometry as the map's */}
        <motion.svg className={s.cloudA} viewBox="0 0 120 44" aria-hidden animate={{ x: [0, 14, 0] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}>
          <path d="M18 40 H104 A16 16 0 0 0 98 10 A22 22 0 0 0 58 6 A18 18 0 0 0 26 18 A12 12 0 0 0 18 40Z" fill="#fff" />
          <path d="M18 40 H104 A16 16 0 0 0 112 30 H12 A12 12 0 0 0 18 40Z" fill="var(--soca-light)" />
        </motion.svg>
        <motion.svg className={s.cloudB} viewBox="0 0 120 44" aria-hidden animate={{ x: [0, -10, 0] }} transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}>
          <path d="M18 40 H104 A16 16 0 0 0 98 10 A22 22 0 0 0 58 6 A18 18 0 0 0 26 18 A12 12 0 0 0 18 40Z" fill="#fff" />
          <path d="M18 40 H104 A16 16 0 0 0 112 30 H12 A12 12 0 0 0 18 40Z" fill="var(--soca-light)" />
        </motion.svg>

        <div className={s.brand}>
          <h1 className={s.word} aria-label="Slovingo">
            {[...WORD].map((ch, i) => (
              <motion.span
                key={i}
                aria-hidden
                initial={{ y: -70, opacity: 0, rotate: i % 2 ? 10 : -10 }}
                animate={{ y: 0, opacity: 1, rotate: 0 }}
                transition={{ delay: 0.55 + i * 0.05, type: 'spring', stiffness: 520, damping: 15 }}
                onAnimationComplete={i === WORD.length - 1 ? () => sfx.pop() : undefined}
              >
                {ch}
              </motion.span>
            ))}
          </h1>
          <motion.p className={s.tag} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }}>
            Slovenian for your life in Maribor
          </motion.p>
        </div>

        <div className={s.stage}>
          {/* Zlatko climbs up from behind the peaks */}
          <motion.div className={s.mascot} initial={{ y: 170 }} animate={{ y: 0 }} transition={{ delay: 0.15, type: 'spring', stiffness: 150, damping: 13 }}>
            <Zlatko state="happy" size={short ? 160 : 190} cosmetic="scarf-poppy" />
          </motion.div>
          <svg className={s.peaks} viewBox="0 0 375 150" preserveAspectRatio="none" aria-hidden>
            {/* back range */}
            <path d="M0 96 L46 62 L84 84 L132 40 L170 70 L214 30 L260 74 L300 50 L375 92 V150 H0Z" fill="var(--soca-shadow)" />
            {/* Triglav's three heads with snow */}
            <path d="M132 40 L148 52 L141 55 L132 48 L123 56 L117 52Z" fill="#fff" />
            <path d="M214 30 L232 46 L222 49 L214 41 L205 50 L198 45Z" fill="#fff" />
            {/* front hills and the Soča bend */}
            <path d="M0 112 C70 92 120 118 190 104 C260 90 310 112 375 100 V150 H0Z" fill="var(--soca-deep)" />
            <path d="M0 150 C40 132 96 140 150 128 C205 116 240 136 300 126 C330 121 352 124 375 120 V150Z" fill="var(--paper)" />
          </svg>
        </div>
      </div>

      <motion.div className={s.panel} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.0, type: 'spring', stiffness: 260, damping: 24 }}>
        <p className={s.hello}>
          <b>Živjo!</b> I'm {MASCOT_NAME}. Ready for your first word?
        </p>
        <Button block onClick={onStart} data-testid="welcome-start">
          Get started
        </Button>
        <Button block variant="white" onClick={onSignIn} data-testid="welcome-signin">
          I already have an account
        </Button>
      </motion.div>
    </div>
  );
}
