/**
 * Unit skip test ("Jump here?"): the intro, the row of test hearts in the run's top bar, the friendly fail screen
 * and the "You unlocked …!" slide (first Results slide on a pass).
 * Soča turquoise on light screens (Legendary is the dark one). Flat art: 2–3 tones, no outlines, no gradients.
 */
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { Zlatko } from '../characters/Zlatko';
import { Button } from '../components/ui/Button';
import { Confetti } from '../components/Confetti';
import { HeartIcon, XpIcon } from '../components/icons';
import { Scene, REGION_NAMES } from '../components/Scenes';
import { useGame } from '../store/game';
import { SKIP_HEARTS, SKIP_LEN } from '../engine/build';
import { SKIP_XP } from '../lib/xp';
import { sfx } from '../lib/sound';
import type { Unit } from '../content/types';
import { Odometer } from './Results';
import s from './SkipTest.module.css';

/* ───────────── art ───────────── */

/** Two stacked chevrons pointing up the trail: the "jump ahead" mark (map button, intro coin). */
export function JumpGlyph({ size = 24, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M5.5 12.5 L12 6.5 L18.5 12.5" fill="none" stroke={color} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 19 L12 13 L18.5 19" fill="none" stroke={color} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
    </svg>
  );
}

/** Zlatko's stage on the intro: a flat Soča-turquoise disc seen from above, chevrons along its edge. */
function Stage({ width = 220 }: { width?: number }) {
  return (
    <svg className={s.stage} width={width} height={width * 0.36} viewBox="0 0 220 80" aria-hidden>
      <ellipse cx="110" cy="48" rx="104" ry="29" fill="var(--soca-deep)" />
      <rect x="6" y="29" width="208" height="19" fill="var(--soca-deep)" />
      <ellipse cx="110" cy="29" rx="104" ry="29" fill="var(--soca)" />
      <ellipse cx="110" cy="29" rx="78" ry="20" fill="var(--soca-shadow)" />
      <ellipse cx="110" cy="27" rx="70" ry="16" fill="var(--soca)" />
      <path d="M46 23 A66 15 0 0 1 98 12" fill="none" stroke="var(--soca-light)" strokeWidth="5" strokeLinecap="round" />
      {[34, 72, 110, 148, 186].map((x, i) => (
        <path key={x} d={`M${x - 6} ${55 + Math.sin((i / 4) * Math.PI) * 9} l6 -5 l6 5`} fill="none" stroke="var(--soca-light)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/** The run's hearts: five small hearts in the top bar, the lost ones grey (account hearts aren't shown or touched). */
export function TestHearts({ hearts, lost }: { hearts: number; lost: number }) {
  return (
    <span className={s.hearts} aria-label={`${hearts} test hearts left`}>
      {Array.from({ length: SKIP_HEARTS }, (_, i) => {
        const gone = i >= hearts;
        const justLost = lost > 0 && i === hearts;
        return (
          <motion.span key={justLost ? `l${lost}` : i} initial={false} animate={justLost ? { scale: [1, 1.5, 0.7, 1], y: [0, -6, 2, 0] } : {}} transition={{ duration: 0.55 }}>
            <HeartIcon size={17} muted={gone} />
          </motion.span>
        );
      })}
    </span>
  );
}

/* ───────────── intro ───────────── */

export function SkipIntro({ unit, onStart, onLater }: { unit: Unit; onStart: () => void; onLater: () => void }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  useEffect(() => {
    const t = setTimeout(() => sfx.whoosh(), 150);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={s.screen}>
      <div className={s.top}>
        <p className={s.kicker}>
          <span className={s.kickerMark}>
            <JumpGlyph size={16} />
          </span>
          Jump to Unit {unit.index} · {REGION_NAMES[unit.region]}
        </p>
        <div className={s.hero}>
          <div className={s.heroBack} />
          <motion.div className={s.heroZlatko} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}>
            <Zlatko state="happy" size={180} cosmetic={cosmetic} />
          </motion.div>
          <Stage />
        </div>
        <motion.h1 className={s.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, type: 'spring', stiffness: 260, damping: 20 }}>
          Pass this test to jump ahead to “{unit.title}”
        </motion.h1>
        <motion.p className={s.text} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
          {SKIP_LEN} exercises on what you'd skip. You get {SKIP_HEARTS} test hearts, and your own hearts stay safe.
        </motion.p>
        <motion.div className={s.heartRow} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.65, type: 'spring', stiffness: 380, damping: 16 }}>
          {Array.from({ length: SKIP_HEARTS }, (_, i) => (
            <motion.span key={i} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.7 + i * 0.07 }}>
              <HeartIcon size={30} />
            </motion.span>
          ))}
        </motion.div>
      </div>
      <div className={s.actions}>
        <Button block onClick={onStart} icon={<JumpGlyph size={22} />}>
          Start the test
        </Button>
        <button
          className={s.later}
          onClick={() => {
            sfx.tap();
            onLater();
          }}
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}

/* ───────────── fail ───────────── */

export function SkipFail({ unit, correct, total, onRetry, onBack }: { unit?: Unit; correct: number; total: number; onRetry: () => void; onBack: () => void }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  useEffect(() => {
    sfx.wrong();
  }, []);
  return (
    <div className={s.screen}>
      <div className={s.top}>
        <div className={s.hero}>
          <div className={`${s.heroBack} ${s.heroBackSoft}`} />
          <div className={s.heroZlatko}>
            <Zlatko state="talking" size={170} cosmetic={cosmetic} />
          </div>
          <Stage />
        </div>
        <motion.h1 className={s.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          Not this time!
        </motion.h1>
        <p className={s.text}>
          The test hearts ran out, but you lost nothing: your hearts, streak and lessons are just as they were. The trail
          {unit ? ` to “${unit.title}”` : ''} is still there, one lesson at a time.
        </p>
        <motion.div className={s.score} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.4, type: 'spring', stiffness: 380, damping: 16 }}>
          <b>
            {correct} / {total}
          </b>
          right before the hearts ran out
        </motion.div>
      </div>
      <div className={s.actions}>
        <Button block onClick={onRetry}>
          Try again
        </Button>
        <button
          className={s.later}
          onClick={() => {
            sfx.tap();
            onBack();
          }}
        >
          Back to the map
        </button>
      </div>
    </div>
  );
}

/* ───────────── pass (first Results slide) ───────────── */

export function SkipSlide({ unit, xp }: { unit: Unit; xp: number }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  useEffect(() => {
    sfx.complete();
    const t = setTimeout(() => sfx.levelUp(), 800);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={s.pass}>
      <Confetti count={64} originY={0.3} />
      <motion.div className={s.postcard} initial={{ scale: 0.4, rotate: -10, opacity: 0 }} animate={{ scale: 1, rotate: -2, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 14, delay: 0.1 }}>
        <div className={s.postcardArt}>
          <Scene region={unit.region} />
        </div>
        <span className={s.postcardTag}>
          Unit {unit.index} · {REGION_NAMES[unit.region]}
        </span>
      </motion.div>
      <motion.div className={s.passZlatko} initial={{ y: 120, scale: 0.6 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 12, delay: 0.45 }}>
        <Zlatko state="celebrate" size={150} cosmetic={cosmetic} />
      </motion.div>
      <motion.h1 className={s.passTitle} initial={{ opacity: 0, y: 18, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.75, type: 'spring', stiffness: 300, damping: 16 }}>
        You unlocked “{unit.title}”!
      </motion.h1>
      <motion.p className={s.text} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.95 }}>
        The lessons you jumped over are marked done, and their words are in your review deck.
      </motion.p>
      <motion.div className={s.xpStat} initial={{ opacity: 0, y: 24, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 1.1, type: 'spring', stiffness: 300, damping: 18 }}>
        <span className={s.xpLabel}>Total XP</span>
        <span className={s.xpValue}>
          <XpIcon size={26} />
          <Odometer value={xp || SKIP_XP} delay={1.3} />
        </span>
      </motion.div>
    </div>
  );
}

/* ───────────── map entry ───────────── */

/** "Jump here?" on the first locked unit's header (and its section divider): opens the skip test. */
export function JumpButton({ unit, onJump }: { unit: Unit; onJump: (u: Unit) => void }) {
  return (
    <motion.button
      className={s.jump}
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.2 }}
      onClick={(e) => {
        e.stopPropagation();
        sfx.tap();
        onJump(unit);
      }}
      aria-label={`Jump here? Take a test to unlock unit ${unit.index}`}
    >
      <span className={s.jumpMark}>
        <JumpGlyph size={20} />
      </span>
      Jump here?
    </motion.button>
  );
}
