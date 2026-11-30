/**
 * Legendary replay: the dark, quiet intro, the gold run bar with its checkpoint coins, the halfway slide,
 * the "So close!" fail screen and the dark-gold finish slide (used by Results).
 * Art follows the app's flat rules: 2–3 tones per colour, no outlines, no gradients.
 */
import { motion } from 'motion/react';
import { useEffect, type ReactNode } from 'react';
import { Zlatko } from '../characters/Zlatko';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { ChestIcon } from '../components/icons';
import { useGame } from '../store/game';
import { LEGENDARY } from '../lib/xp';
import { LEGENDARY_LEN } from '../engine/build';
import { sfx } from '../lib/sound';
import { Odometer } from './Results';
import s from './Legendary.module.css';

/* ───────────── art ───────────── */

/** Zlatorog's two curled horns over a crown band: the Legendary mark (map node, buttons, coins). */
export function HornMark({ size = 24, color = 'var(--legend-cream)', band = color }: { size?: number; color?: string; band?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M9.6 17 C9.4 12.4 8.8 8.6 6.9 5.6 C5.7 3.7 3.3 3.9 3.4 6.1" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
      <path d="M14.4 17 C14.6 12.4 15.2 8.6 17.1 5.6 C18.3 3.7 20.7 3.9 20.6 6.1" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
      <rect x="6" y="16.4" width="12" height="4.6" rx="2.3" fill={band} />
    </svg>
  );
}

/** A flat gold coin, face-on: rim, face, a highlight crescent and something in the middle. */
export function Coin({ size = 40, dim, children }: { size?: number; dim?: boolean; children?: ReactNode }) {
  const [rim, face, hi] = dim ? ['#c9ced0', '#e3e7e8', '#f1f3f4'] : ['var(--legend-shadow)', 'var(--legend)', 'var(--gold)'];
  return (
    <span className={s.coin} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
        <circle cx="20" cy="21.5" r="18.5" fill={rim} />
        <circle cx="20" cy="19.5" r="18.5" fill={face} />
        <circle cx="20" cy="19.5" r="13.5" fill={hi} />
        <path d="M9.5 15 A11.5 11.5 0 0 1 18 8.3" fill="none" stroke={dim ? '#fff' : 'var(--legend-cream)'} strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <span className={s.coinInner} style={{ fontSize: size * 0.36, color: dim ? '#9aa5a8' : 'var(--legend-shadow)' }}>
        {children}
      </span>
    </span>
  );
}

/** Zlatko's stage: a big coin pedestal seen from the front-above, flat rays turning slowly behind it. */
function Pedestal({ width = 230 }: { width?: number }) {
  return (
    <svg className={s.pedestal} width={width} height={width * 0.36} viewBox="0 0 230 83" aria-hidden>
      <ellipse cx="115" cy="50" rx="108" ry="30" fill="var(--legend-shadow)" />
      <rect x="7" y="30" width="216" height="20" fill="var(--legend-shadow)" />
      <ellipse cx="115" cy="30" rx="108" ry="30" fill="var(--legend)" />
      <ellipse cx="115" cy="30" rx="82" ry="21" fill="var(--gold)" />
      <path d="M48 24 A70 17 0 0 1 104 12" fill="none" stroke="var(--legend-cream)" strokeWidth="5" strokeLinecap="round" />
      {/* the notches along the coin's edge */}
      {Array.from({ length: 11 }, (_, i) => (
        <rect key={i} x={22 + i * 18.6} y={44 + Math.sin((i / 10) * Math.PI) * 13} width="5" height="9" rx="2.5" fill="#8a5000" />
      ))}
    </svg>
  );
}

function Rays({ size = 420 }: { size?: number }) {
  return (
    <svg className={s.rays} width={size} height={size} viewBox="-100 -100 200 200" aria-hidden>
      <circle r="100" fill="var(--night-2)" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M0 0 L-9 -100 L9 -100 Z" fill="var(--night-3)" transform={`rotate(${i * 30})`} />
      ))}
      <circle r="44" fill="var(--night-3)" />
    </svg>
  );
}

/** Four-point gold sparkles that twinkle around a hero. */
function Sparkles({ spots }: { spots: [number, number, number][] }) {
  return (
    <>
      {spots.map(([x, y, size], i) => (
        <motion.svg
          key={i}
          className={s.sparkle}
          style={{ left: `${x}%`, top: `${y}%` }}
          width={size}
          height={size}
          viewBox="0 0 20 20"
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: [0, 1, 0.55, 1], rotate: 0 }}
          transition={{ duration: 1.8, delay: 0.3 + i * 0.22, repeat: Infinity, repeatDelay: 0.6 + (i % 3) * 0.5 }}
          aria-hidden
        >
          <path d="M10 0 C11 6 14 9 20 10 C14 11 11 14 10 20 C9 14 6 11 0 10 C6 9 9 6 10 0 Z" fill={i % 2 ? 'var(--legend-cream)' : 'var(--gold)'} />
        </motion.svg>
      ))}
    </>
  );
}

function Hero({ state, sparkles = true, dim }: { state: 'celebrate' | 'sad'; sparkles?: boolean; dim?: boolean }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  return (
    <div className={s.hero}>
      <Rays />
      {sparkles && <Sparkles spots={[[12, 18, 22], [82, 12, 16], [88, 52, 24], [6, 58, 14], [70, 30, 12], [24, 40, 10]]} />}
      <div className={`${s.heroStage} ${dim ? s.dim : ''}`}>
        <div className={s.heroZlatko}>
          <Zlatko state={state} size={190} cosmetic={cosmetic} />
        </div>
        <Pedestal />
      </div>
    </div>
  );
}

/* ───────────── intro ───────────── */

export function LegendaryIntro({ lessonTitle, onStart, onLater }: { lessonTitle: string; onStart: () => void; onLater: () => void }) {
  useEffect(() => {
    const t = setTimeout(() => sfx.whoosh(), 150);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={s.dark}>
      <motion.div className={s.darkTop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
        <p className={s.kicker}>
          <HornMark size={18} color="var(--legend)" /> Legendary · {lessonTitle}
        </p>
        <Hero state="celebrate" />
        <motion.h1 className={s.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, type: 'spring', stiffness: 260, damping: 20 }}>
          Prove you're a legend
        </motion.h1>
        <motion.p className={s.text} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55 }}>
          {LEGENDARY_LEN} tough exercises, one heart, no hints. Reach halfway and {LEGENDARY.checkpoint} XP is yours to keep.
        </motion.p>
      </motion.div>
      <div className={s.darkActions}>
        <Button block variant="gold" className={s.legendBtn} icon={<HornMark size={22} />} onClick={onStart}>
          Start +{LEGENDARY.total} XP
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

/* ───────────── run bar ───────────── */

/** The gold run bar with two milestone coins: the banked checkpoint at 50 % and the finish. */
export function LegendaryBar({ value, pulse, banked }: { value: number; pulse: number; banked: boolean }) {
  const done = value >= 0.999;
  return (
    <div className={s.bar}>
      <ProgressBar value={value} height={18} color="gold" pulse={pulse} />
      {[
        [50, LEGENDARY.checkpoint, banked],
        [100, LEGENDARY.total, done],
      ].map(([at, xp, lit]) => (
        <motion.span
          key={String(at)}
          className={s.barCoin}
          style={{ left: `${at}%` }}
          initial={false}
          animate={lit ? { scale: [1, 1.45, 1], rotate: [0, -12, 0] } : { scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <Coin size={30} dim={!lit}>
            {xp as number}
          </Coin>
        </motion.span>
      ))}
    </div>
  );
}

/* ───────────── halfway slide ───────────── */

export function LegendaryCheckpoint({ onContinue }: { onContinue: () => void }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  useEffect(() => {
    sfx.chest();
  }, []);
  return (
    <div className={s.checkpoint}>
      <div className={s.cpBody}>
      <div className={s.cpStage}>
        <motion.div initial={{ scale: 0, rotate: -40, y: 40 }} animate={{ scale: 1, rotate: 0, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 13, delay: 0.1 }}>
          <Coin size={128}>+{LEGENDARY.checkpoint}</Coin>
        </motion.div>
        <Sparkles spots={[[14, 10, 20], [80, 4, 14], [86, 60, 22], [8, 66, 12]]} />
        <div className={s.cpZlatko}>
          <Zlatko state="happy" size={120} cosmetic={cosmetic} />
        </div>
      </div>
      <motion.h2 className={s.cpTitle} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
        Halfway there!
      </motion.h2>
      <motion.p className={s.cpText} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
        Here's {LEGENDARY.checkpoint} XP for your hard work so far. It's yours to keep, even if you slip later.
      </motion.p>
      </div>
      <div className={s.cpActions}>
        <Button block variant="gold" onClick={onContinue}>
          Continue
        </Button>
      </div>
    </div>
  );
}

/* ───────────── fail ───────────── */

export function LegendaryFail({ banked, chests, onRetry, onBack, onChest }: { banked: number; chests: number; onRetry: () => void; onBack: () => void; onChest: () => void }) {
  useEffect(() => {
    sfx.wrong();
  }, []);
  return (
    <div className={s.dark}>
      <div className={s.darkTop}>
        <Hero state="sad" sparkles={false} dim />
        <motion.h1 className={s.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          So close!
        </motion.h1>
        <p className={s.text}>
          {banked
            ? 'One slip ends a Legendary run, but the checkpoint XP is safe. Tries are unlimited.'
            : `One slip ends a Legendary run. Make it to halfway and ${LEGENDARY.checkpoint} XP is banked. Tries are unlimited.`}
        </p>
        <motion.div className={`${s.banked} ${banked ? '' : s.bankedNone}`} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 380, damping: 16 }}>
          <Coin size={34} dim={!banked}>
            {banked || 0}
          </Coin>
          {banked ? `${banked} XP banked` : 'No XP banked yet'}
        </motion.div>
      </div>
      <div className={s.darkActions}>
        {chests > 0 ? (
          <Button block variant="gold" icon={<ChestIcon size={24} />} onClick={onChest}>
            Open chest
          </Button>
        ) : (
          <Button block variant="gold" className={s.legendBtn} onClick={onRetry}>
            Try again
          </Button>
        )}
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

/* ───────────── finish (first Results slide) ───────────── */

export function LegendarySlide({ xp, lessonTitle }: { xp: number; lessonTitle?: string }) {
  useEffect(() => {
    sfx.complete();
    const t = setTimeout(() => sfx.levelUp(), 700);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={s.finish}>
      <motion.div initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 15 }}>
        <Hero state="celebrate" />
      </motion.div>
      <motion.div className={s.badge} initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.5, type: 'spring', stiffness: 420, damping: 12 }}>
        <Coin size={64}>
          <HornMark size={34} color="var(--legend-shadow)" />
        </Coin>
      </motion.div>
      <motion.h1 className={`${s.title} ${s.finishTitle}`} initial={{ opacity: 0, y: 18, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.65, type: 'spring', stiffness: 300, damping: 16 }}>
        Legendary!
      </motion.h1>
      <motion.p className={s.text} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.85 }}>
        {lessonTitle ? `“${lessonTitle}” is legendary now. Look for its golden horns on the map.` : 'This lesson is legendary now.'}
      </motion.p>
      <motion.div className={s.xpStat} initial={{ opacity: 0, y: 24, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 1, type: 'spring', stiffness: 300, damping: 18 }}>
        <span className={s.xpLabel}>Total XP</span>
        <span className={s.xpValue}>
          +<Odometer value={xp} delay={1.2} />
        </span>
      </motion.div>
    </div>
  );
}
