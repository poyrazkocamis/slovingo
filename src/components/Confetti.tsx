import { motion } from 'motion/react';
import { useMemo } from 'react';

/**
 * Confetti burst in the app's own style: chunky flat shapes (rounded squares, dots,
 * little golden horns and edelweiss-like stars) in palette colours.
 */
const COLORS = ['#12b3ae', '#ffbd2e', '#ff5c5c', '#3cc062', '#3a8ef0', '#ff8a1f'];

const SHAPES = [
  (c: string) => <rect x="-5" y="-3.5" width="10" height="7" rx="2" fill={c} />,
  (c: string) => <circle r="4.5" fill={c} />,
  (c: string) => <path d="M-3 6 C-7 -1 -4 -7 2 -7 C-1 -4 -1 0 3 4Z" fill={c} />, // tiny horn
  (c: string) => <path d="M0 -6 L1.8 -1.8 6 0 1.8 1.8 0 6 -1.8 1.8 -6 0 -1.8 -1.8Z" fill={c} />, // star
];

export function Confetti({ count = 46, originY = 0.35, spread = 1 }: { count?: number; originY?: number; spread?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = Math.random() * Math.PI * 2;
        const dist = (90 + Math.random() * 150) * spread;
        return {
          id: i,
          color: COLORS[i % COLORS.length],
          shape: SHAPES[i % SHAPES.length],
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist * 0.8 - 60,
          fall: 260 + Math.random() * 260,
          rot: (Math.random() - 0.5) * 720,
          scale: 0.8 + Math.random() * 0.9,
          delay: Math.random() * 0.12,
          dur: 1.6 + Math.random() * 0.9,
        };
      }),
    [count, spread],
  );
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 30 }} aria-hidden>
      <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <svg x="50%" y={`${originY * 100}%`} overflow="visible">
          {pieces.map((p) => (
            <motion.g
              key={p.id}
              initial={{ x: 0, y: 0, rotate: 0, scale: 0, opacity: 1 }}
              animate={{
                x: [0, p.dx, p.dx * 1.15],
                y: [0, p.dy, p.dy + p.fall],
                rotate: [0, p.rot * 0.5, p.rot],
                scale: [0, p.scale, p.scale],
                opacity: [1, 1, 0],
              }}
              transition={{ duration: p.dur, delay: p.delay, times: [0, 0.3, 1], ease: ['easeOut', 'easeIn'] }}
            >
              {p.shape(p.color)}
            </motion.g>
          ))}
        </svg>
      </svg>
    </div>
  );
}
