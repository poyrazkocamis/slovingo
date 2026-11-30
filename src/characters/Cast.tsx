/**
 * Supporting cast: the people you meet in Maribor.
 * v3: illustrated sprites (art/concepts/gemini/*-sheet.jpg → scripts/cutout.mjs → src/assets/characters/<who>/<state>.webp),
 * front-facing, one pose per state, shared scale + baseline. Motion from code (breathe, hop, talk bob, slump).
 * Characters without sprites yet fall back to the hand-built SVG rig (CastRig).
 * Public API unchanged: <CastMember who state size className />.
 */
import { motion, type Transition, type TargetAndTransition } from 'motion/react';
import type { CastId } from './names';
import { CastRig, type CastState } from './CastRig';
import { useMouth } from './useMouth';

export type { CastState };

const FILES = import.meta.glob('../assets/characters/*/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const STATES: CastState[] = ['idle', 'talking', 'happy', 'sad'];
type Frame = CastState | 'talk0' | 'talk1' | 'talk2';
const FRAMES: Frame[] = [...STATES, 'talk0', 'talk1', 'talk2'];
const sprite = (who: CastId, st: Frame) => FILES[`../assets/characters/${who}/${st}.webp`];
const hasTalk = (who: CastId) => !!sprite(who, 'talk0') && !!sprite(who, 'talk1') && !!sprite(who, 'talk2');
const hasSprites = (who: CastId) => STATES.every((st) => sprite(who, st));

const loop = (duration: number, extra: Transition = {}): Transition => ({ duration, repeat: Infinity, ease: 'easeInOut', ...extra });

function motionFor(state: CastState): TargetAndTransition {
  switch (state) {
    case 'happy':
      return { y: ['0%', '-7%', '0%', '-3%', '0%'], scaleY: [1, 1.03, 0.96, 1.01, 1], rotate: 0, transition: { duration: 0.7 } };
    case 'talking':
      return { y: ['0%', '-1%', '0%', '-0.5%', '0%'], rotate: [0, -1.2, 0, 1.2, 0], scaleY: [1, 1.012, 0.995, 1.008, 1], transition: loop(1.1) };
    case 'sad':
      return { y: '1.5%', scaleY: [0.975, 0.985, 0.975], rotate: 0, transition: loop(3) };
    default:
      return { y: '0%', scaleY: [1, 1.015, 1], rotate: 0, transition: loop(2.8) };
  }
}

interface Props {
  who: CastId;
  state?: CastState;
  size?: number;
  className?: string;
}

export function CastMember({ who, state = 'idle', size = 120, className }: Props) {
  // Lip-sync: while talking, the mouth follows this character's own voice; closed when silent.
  const talk = state === 'talking' && hasTalk(who);
  const mouth = useMouth(who, talk);
  if (!hasSprites(who)) return <CastRig who={who} state={state} size={size} className={className} />;
  const frame: Frame = talk ? (`talk${mouth ?? 0}` as Frame) : state;
  const height = size * (170 / 160);
  return (
    <div className={className} role="img" aria-label={who} style={{ position: 'relative', width: size, height, flex: 'none' }}>
      <div style={{ position: 'absolute', left: '30%', right: '30%', bottom: '0.5%', height: '3.5%', borderRadius: '50%', background: 'rgba(23,52,61,0.12)' }} />
      <motion.div key={state} style={{ position: 'absolute', inset: 0, originY: 1 }} animate={motionFor(state)}>
        <motion.div key={state + '-pop'} style={{ position: 'absolute', inset: 0, originY: 1 }} initial={{ scale: 0.95 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>
          {FRAMES.filter((st) => sprite(who, st)).map((st) => (
            <img
              key={st}
              src={sprite(who, st)}
              alt=""
              draggable={false}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'center bottom', opacity: st === frame ? 1 : 0, pointerEvents: 'none', userSelect: 'none' }}
            />
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
}
