/**
 * Chest opening, Duolingo-style: a calm white screen, the chest hops and wiggles, the learner taps Open,
 * it rattles, pops open with a squash, and the reward rises out of it while the amount counts up.
 * Chest art: flat illustrated sprites (src/assets/chests/<tier>-<closed|open>.webp, cut from a Gemini sheet).
 */
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store/game';
import { COSMETICS, describeReward, type ChestReward, type ChestTier } from '../lib/rewards';
import { sfx } from '../lib/sound';
import { Button } from './ui/Button';
import { Confetti } from './Confetti';
import { FreezeIcon, XpIcon } from './icons';
import { Zlatko } from '../characters/Zlatko';
import s from './ChestModal.module.css';

const CHESTS = import.meta.glob('../assets/chests/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
/** The chest sprite of a tier, closed or open. */
export const chestSrc = (tier: ChestTier, open = false) => CHESTS[`../assets/chests/${tier}-${open ? 'open' : 'closed'}.webp`];

/** Chest picture, closed or open (both sprites share one canvas, so swapping never shifts it). */
export function ChestArt({ open, tier = 'wood', size = 180 }: { open: boolean; tier?: ChestTier; size?: number }) {
  return (
    <motion.img
      key={open ? 'open' : 'closed'}
      src={chestSrc(tier, open)}
      alt=""
      draggable={false}
      className={s.chestImg}
      style={{ width: size, height: size * 1.2, originY: 1 }}
      initial={open ? { scaleY: 0.72, scaleX: 1.18 } : false}
      animate={{ scaleY: 1, scaleX: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 11 }}
    />
  );
}

const TIER_TITLE: Record<ChestTier, string> = { wood: 'You found a chest!', silver: 'Silver chest!', gold: 'Golden chest!' };

/** What rises out of the chest. */
function RewardArt({ r }: { r: ChestReward }) {
  if (r.kind === 'xp') return <XpIcon size={104} />;
  if (r.kind === 'freeze') return <FreezeIcon size={104} />;
  if (r.kind === 'boost')
    return (
      <span className={s.boost}>
        <XpIcon size={96} />
        <b>2×</b>
      </span>
    );
  return <Zlatko state="happy" size={150} cosmetic={COSMETICS.find((c) => c.id === r.id)?.id} />;
}

/** Counts from 0 up to `to` once mounted (the "+25" roll-up). */
function RollUp({ to, prefix = '' }: { to: number; prefix?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      const next = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (next !== last) {
        last = next;
        setN(next);
        sfx.tick();
      }
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return (
    <>
      {prefix}
      {n}
    </>
  );
}

/** The big line once open: a counted number for amounts, the plain title otherwise. */
function Headline({ r, title }: { r: ChestReward; title: string }) {
  if (r.kind === 'xp')
    return (
      <>
        <RollUp to={r.amount} prefix="+" /> XP
      </>
    );
  if (r.kind === 'freeze' && r.amount > 1)
    return (
      <>
        <RollUp to={r.amount} /> streak freezes
      </>
    );
  return <>{title}</>;
}

export function ChestModal({ chestId, onClose }: { chestId: string; onClose: () => void }) {
  const chest = useGame((g) => g.chests.find((c) => c.id === chestId));
  const openChest = useGame((g) => g.openChest);
  const [phase, setPhase] = useState<'closed' | 'shaking' | 'open'>('closed');
  const [reward, setReward] = useState<ChestReward | null>(null);
  const [tier] = useState<ChestTier>(() => chest?.tier ?? 'wood');
  const [source] = useState(() => chest?.source ?? 'Reward');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const open = () => {
    if (phase !== 'closed') return;
    setPhase('shaking');
    sfx.tap();
    timer.current = window.setTimeout(() => {
      setReward(openChest(chestId));
      setPhase('open');
      sfx.chest();
    }, 750);
  };

  const desc = reward ? describeReward(reward) : null;
  const isOpen = phase === 'open' && !!reward && !!desc;

  return (
    <motion.div className={`${s.overlay} ${s[tier]}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-phase={phase}>
      {isOpen && <Confetti originY={0.42} count={40} />}

      <div className={s.head}>
        <AnimatePresence mode="wait" initial={false}>
          {isOpen && reward && desc ? (
            <motion.div key="won" className={s.headInner} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35, type: 'spring', stiffness: 420, damping: 22 }}>
              <h2 className={`${s.title} ${s.won}`}>
                <Headline r={reward} title={desc.title} />
              </h2>
              <p className={s.sub}>{desc.sub}</p>
            </motion.div>
          ) : (
            <motion.div key="chest" className={s.headInner} exit={{ y: -12, opacity: 0, transition: { duration: 0.15 } }}>
              <p className={s.kicker}>{source}</p>
              <h2 className={s.title}>{TIER_TITLE[tier]}</h2>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className={s.stage} onClick={open}>
        <span className={s.disc} />
        <AnimatePresence>
          {isOpen && (
            <motion.svg
              key="rays"
              viewBox="-100 -100 200 200"
              className={s.rays}
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 140, damping: 16 }}
              aria-hidden
            >
              <g className={s.spin}>
                {Array.from({ length: 16 }).map((_, i) => (
                  <path key={i} d="M0 0 L-7 -100 L7 -100 Z" transform={`rotate(${i * 22.5})`} />
                ))}
              </g>
            </motion.svg>
          )}
        </AnimatePresence>

        <motion.div
          className={s.chest}
          initial={{ y: 40, scale: 0.6, opacity: 0 }}
          animate={
            phase === 'closed'
              ? { opacity: 1, scale: 1, y: [0, 0, -16, 0, 0, 0, 0], rotate: [0, 0, 0, 0, -4, 4, 0] }
              : phase === 'shaking'
                ? { opacity: 1, y: 0, rotate: [0, -5, 5, -7, 7, -9, 9, -5, 0], scale: [1, 1.03, 1.03, 1.06, 1.06, 1.08, 1.08, 1.1, 1.1] }
                : { opacity: 1, y: 0, rotate: 0, scale: 1 }
          }
          transition={
            phase === 'closed'
              ? { opacity: { duration: 0.2 }, scale: { type: 'spring', stiffness: 380, damping: 14 }, y: { duration: 1.8, repeat: Infinity, delay: 0.5, ease: 'easeInOut' }, rotate: { duration: 1.8, repeat: Infinity, delay: 0.5 } }
              : phase === 'shaking'
                ? { duration: 0.75, ease: 'linear' }
                : { type: 'spring', stiffness: 300, damping: 14 }
          }
          style={{ originY: 1 }}
        >
          <ChestArt open={phase === 'open'} tier={tier} size={200} />
        </motion.div>

        <AnimatePresence>
          {isOpen && reward && (
            <motion.div
              key="reward"
              className={s.reward}
              initial={{ y: 60, scale: 0.2, opacity: 0 }}
              animate={{ y: -135, scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 13, delay: 0.1 }}
            >
              <RewardArt r={reward} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className={s.actions}>
        {isOpen ? (
          <Button block variant="primary" onClick={onClose}>
            Collect
          </Button>
        ) : (
          <Button block variant="gold" onClick={open} disabled={phase !== 'closed'} silent>
            Open
          </Button>
        )}
      </div>
    </motion.div>
  );
}
