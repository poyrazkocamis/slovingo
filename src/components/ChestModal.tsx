import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useGame } from '../store/game';
import { COSMETICS, describeReward, type ChestReward, type ChestTier } from '../lib/rewards';
import { sfx } from '../lib/sound';
import { Button } from './ui/Button';
import { Confetti } from './Confetti';
import { SnowflakeIcon, XpIcon } from './icons';
import { Zlatko } from '../characters/Zlatko';
import s from './ChestModal.module.css';

const CHESTS = import.meta.glob('../assets/chests/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
/** The chest sprite of a tier, closed or open. */
export const chestSrc = (tier: ChestTier, open = false) => CHESTS[`../assets/chests/${tier}-${open ? 'open' : 'closed'}.webp`];

/**
 * Big chest: illustrated closed/open sprites. Opening = squash, then pop to the open sprite with an overshoot,
 * while flat light rays spin up behind it.
 */
export function ChestArt({ open, tier = 'wood', size = 180 }: { open: boolean; tier?: ChestTier; size?: number }) {
  const src = (o: boolean) => chestSrc(tier, o);
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <AnimatePresence>
        {open && (
          <motion.svg
            key="rays"
            viewBox="0 0 200 200"
            style={{ position: 'absolute', left: -size * 0.2, top: -size * 0.2, width: size * 1.4, height: size * 1.4, overflow: 'visible', opacity: 0.75 }}
            initial={{ scale: 0, opacity: 0, rotate: 0 }}
            animate={{ scale: 1, opacity: 1, rotate: 360 }}
            transition={{ scale: { type: 'spring', stiffness: 160, damping: 14 }, opacity: { duration: 0.3 }, rotate: { duration: 14, repeat: Infinity, ease: 'linear' } }}
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <path key={i} d="M100 100 L93 0 L107 0Z" fill={i % 2 ? '#fff3cf' : '#ffe39a'} transform={`rotate(${i * 30} 100 100)`} />
            ))}
          </motion.svg>
        )}
      </AnimatePresence>
      <motion.img
        key={open ? 'open' : 'closed'}
        src={src(open)}
        alt=""
        draggable={false}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'center bottom', originY: 1 }}
        initial={open ? { scaleY: 0.7, scaleX: 1.2 } : false}
        animate={{ scaleY: 1, scaleX: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 9 }}
      />
    </div>
  );
}

function RewardArt({ r }: { r: ChestReward }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  if (r.kind === 'xp' || r.kind === 'boost') return <XpIcon size={96} />;
  if (r.kind === 'freeze') return <SnowflakeIcon size={96} />;
  return <Zlatko state="happy" size={130} cosmetic={COSMETICS.find((c) => c.id === r.id)?.id ?? cosmetic} />;
}

export function ChestModal({ chestId, onClose }: { chestId: string; onClose: () => void }) {
  const chest = useGame((g) => g.chests.find((c) => c.id === chestId));
  const openChest = useGame((g) => g.openChest);
  const [phase, setPhase] = useState<'closed' | 'shaking' | 'open'>('closed');
  const [reward, setReward] = useState<ChestReward | null>(null);
  const [tier] = useState<ChestTier>(() => chest?.tier ?? 'wood');
  const [source] = useState(() => chest?.source ?? 'Reward');

  const open = () => {
    if (phase !== 'closed') return;
    setPhase('shaking');
    sfx.tap();
    setTimeout(() => {
      const r = openChest(chestId);
      setReward(r);
      setPhase('open');
      sfx.chest();
    }, 900);
  };

  const desc = reward ? describeReward(reward) : null;

  return (
    <motion.div className={s.overlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {phase === 'open' && <Confetti originY={0.38} />}
      <div className={s.inner}>
        <p className={s.kicker}>{source}</p>
        <h2 className={s.title}>{phase === 'open' && desc ? desc.title : tier === 'gold' ? 'Golden chest!' : tier === 'silver' ? 'Silver chest!' : 'You found a chest!'}</h2>
        <div className={s.stage} onClick={open}>
          <motion.div
            animate={phase === 'shaking' ? { rotate: [0, -6, 6, -8, 8, -4, 4, 0], scale: [1, 1.05, 1.05, 1.1, 1.1, 1.12, 1.12, 1] } : phase === 'closed' ? { y: [0, -6, 0] } : {}}
            transition={phase === 'closed' ? { duration: 1.6, repeat: Infinity } : { duration: 0.9 }}
          >
            <ChestArt open={phase === 'open'} tier={tier} />
          </motion.div>
          <AnimatePresence>
            {phase === 'open' && reward && (
              <motion.div className={s.reward} initial={{ y: 40, scale: 0.2, opacity: 0 }} animate={{ y: -50, scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.15 }}>
                <RewardArt r={reward} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <p className={s.sub}>{phase === 'open' && desc ? desc.sub : 'Tap to open it'}</p>
        <div className={s.actions}>
          {phase === 'open' ? (
            <Button block variant="gold" onClick={onClose}>
              Collect
            </Button>
          ) : (
            <Button block variant="gold" onClick={open} disabled={phase !== 'closed'} silent>
              Open
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
