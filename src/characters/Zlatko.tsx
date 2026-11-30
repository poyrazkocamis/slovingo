/**
 * Zlatko: the golden-horned chamois (Zlatorog).
 * v4: a code-driven layered SVG rig in flat style (one base tone + one hard shadow tone per colour).
 * Every part is its own group so it really moves: legs, body, arms, head, ears, horns, brows, eyes,
 * eyelids, pupils and a set of mouth shapes. Motion reference: a lively bird mascot (blinks, brow
 * acting, mouth shapes, arms flapping, head moving apart from the body, squash on landings).
 * Canvas 552 × 568 (same as the old sprites, so cosmetics and layouts keep their anchors).
 * Public API unchanged: <Zlatko state size cosmetic className />.
 */
import { motion, AnimatePresence, type Transition, type TargetAndTransition } from 'motion/react';
import { useEffect, useState } from 'react';
import { COSMETICS, DEFAULT_COSMETIC } from '../lib/rewards';
import { useMouth } from './useMouth';
import type { VoiceId } from '../lib/voices';

export type ZlatkoState = 'idle' | 'happy' | 'sad' | 'celebrate' | 'worried' | 'sleeping' | 'talking';

interface Props {
  state?: ZlatkoState;
  size?: number;
  cosmetic?: string | null;
  className?: string;
  /** Which voice clips move his mouth (podcast: his own English + Slovenian voices). */
  voices?: VoiceId[];
}

/* Palette: flat. Base + one shadow per colour. */
const C = {
  fur: '#f4eddf',
  furShade: '#e6d8bd',
  light: '#ffffff',
  horn: '#e9b021',
  hornShade: '#c48d10',
  dark: '#4d423d',
  nose: '#6a5b53',
  hoof: '#5d524c',
  tongue: '#f0767a',
  cheek: '#f6c7b8',
};

const W = 552;
const H = 568;
const MIRROR = `matrix(-1 0 0 1 ${W} 0)`;

const loop = (duration: number, extra: Transition = {}): Transition => ({ duration, repeat: Infinity, ease: 'easeInOut', ...extra });

type Mouth = 'smile' | 'grin' | 'open' | 'half' | 'o' | 'frown' | 'wavy' | 'sleep';
type Eyes = 'open' | 'happy' | 'closed';

/** Randomly timed flag that is true for `on` ms every `min`..`max` ms. */
function usePulse(enabled: boolean, min: number, max: number, on: number) {
  const [flag, setFlag] = useState(false);
  useEffect(() => {
    if (!enabled) {
      setFlag(false);
      return;
    }
    let alive = true;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(() => {
        if (!alive) return;
        setFlag(true);
        t = setTimeout(() => {
          if (!alive) return;
          setFlag(false);
          next();
        }, on);
      }, min + Math.random() * (max - min));
    };
    next();
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [enabled, min, max, on]);
  return flag;
}

/** Idle glances: pupils drift to a new spot now and then. */
function useGlance(enabled: boolean) {
  const [g, setG] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (!enabled) {
      setG({ x: 0, y: 0 });
      return;
    }
    const id = setInterval(() => {
      const r = Math.random();
      setG(r < 0.5 ? { x: 0, y: 0 } : r < 0.7 ? { x: -7, y: 2 } : r < 0.9 ? { x: 7, y: 2 } : { x: 0, y: -5 });
    }, 2200);
    return () => clearInterval(id);
  }, [enabled]);
  return g;
}

export function Zlatko({ state = 'idle', size = 180, cosmetic = DEFAULT_COSMETIC, className, voices = ['narrator'] }: Props) {
  const awake = state !== 'sleeping';
  const blink = usePulse(awake && state !== 'happy' && state !== 'celebrate', 2600, 5200, 150);
  const wave = usePulse(state === 'idle', 6000, 11000, 1500);
  const twitch = usePulse(state === 'idle' || state === 'talking', 3500, 7000, 350);
  const browUp = usePulse(state === 'talking', 1200, 2600, 400);
  const glance = useGlance(state === 'idle');

  // Lip sync: the mouth follows Zlatko's voice clip (0 closed, 1 half, 2 open). Silent = closed smile.
  const lip = useMouth(voices, state === 'talking');

  const eyes: Eyes = state === 'happy' || state === 'celebrate' ? 'happy' : state === 'sleeping' ? 'closed' : 'open';
  const mouth: Mouth =
    state === 'talking'
      ? lip === 2
        ? 'open'
        : lip === 1
          ? 'half'
          : 'smile'
      : state === 'happy'
        ? 'grin'
        : state === 'celebrate'
          ? 'open'
          : state === 'sad'
            ? 'frown'
            : state === 'worried'
              ? 'wavy'
              : state === 'sleeping'
                ? 'sleep'
                : 'smile';

  const pupil = state === 'sad' ? { x: 0, y: 10 } : state === 'sleeping' ? { x: 0, y: 0 } : glance;
  const cos = COSMETICS.find((c) => c.id === cosmetic) ?? null;
  const height = size * (250 / 240);

  /* ---------- per-part motion ---------- */
  const rig: TargetAndTransition =
    state === 'happy'
      ? { y: [0, 6, -58, 0, -16, 0], transition: { duration: 0.75, times: [0, 0.12, 0.42, 0.7, 0.85, 1], ease: 'easeOut' as const } }
      : state === 'celebrate'
        ? { y: [0, 10, -96, 0, -24, 0], transition: loop(1.25, { times: [0, 0.12, 0.45, 0.72, 0.86, 1], repeatDelay: 0.35 }) }
        : state === 'worried'
          ? { y: 0, x: [0, -4, 4, -3, 3, 0], transition: loop(0.5, { repeatDelay: 1.6 }) }
          : { y: 0, x: 0, transition: { duration: 0.4 } };

  const body: TargetAndTransition =
    state === 'happy'
      ? { scaleY: [1, 0.88, 1.06, 0.9, 1.02, 1], scaleX: [1, 1.08, 0.96, 1.07, 0.99, 1], transition: { duration: 0.75, times: [0, 0.12, 0.42, 0.7, 0.85, 1] } }
      : state === 'celebrate'
        ? { scaleY: [1, 0.84, 1.08, 0.86, 1.02, 1], scaleX: [1, 1.1, 0.95, 1.1, 0.99, 1], transition: loop(1.25, { times: [0, 0.12, 0.45, 0.72, 0.86, 1], repeatDelay: 0.35 }) }
        : state === 'sleeping'
          ? { scaleY: [1, 1.035, 1], scaleX: [1, 1.012, 1], transition: loop(3.4) }
          : state === 'sad'
            ? { scaleY: [0.97, 0.985, 0.97], scaleX: 1.015, transition: loop(3.2) }
            : { scaleY: [1, 1.018, 1], scaleX: [1, 0.995, 1], transition: loop(2.8) };

  const head: TargetAndTransition =
    state === 'talking'
      ? { y: [0, -5, 0, -3, 0], rotate: [0, -3, 0, 3, 0], transition: loop(1.4) }
      : state === 'sad'
        ? { y: 14, rotate: 4, transition: { type: 'spring', stiffness: 120, damping: 14 } }
        : state === 'sleeping'
          ? { y: [16, 20, 16], rotate: [7, 8, 7], transition: loop(3.4) }
          : state === 'worried'
            ? { y: 4, rotate: [-2, 2, -2], transition: loop(0.9) }
            : state === 'happy'
              ? { y: [0, 8, -6, 0], rotate: [0, -4, 3, 0], transition: { duration: 0.75 } }
              : state === 'celebrate'
                ? { y: [0, 10, -10, 4, 0], rotate: [0, -5, 5, -3, 0], transition: loop(1.25, { repeatDelay: 0.35 }) }
                : { y: [0, 3, 0], rotate: 0, transition: loop(2.8) };

  // ear: rotate around its root; negative = droop (left ear, mirrored for the right)
  const ear: TargetAndTransition =
    state === 'sad'
      ? { rotate: -34, transition: { type: 'spring', stiffness: 90, damping: 10 } }
      : state === 'sleeping'
        ? { rotate: -24, transition: { duration: 1 } }
        : state === 'worried'
          ? { rotate: -14, transition: { duration: 0.4 } }
          : state === 'celebrate'
            ? { rotate: [0, 18, -6, 0], transition: loop(1.25, { repeatDelay: 0.35 }) }
            : twitch
              ? { rotate: [0, 16, 0, 10, 0], transition: { duration: 0.35 } }
              : { rotate: 0, transition: { duration: 0.4 } };

  // arm: rotate around the shoulder; positive = swings out and up
  const armL: TargetAndTransition =
    state === 'celebrate'
      ? { rotate: [20, 104, 78, 104, 20], transition: loop(1.25, { repeatDelay: 0.35 }) }
      : state === 'happy'
        ? { rotate: [0, 20, 95, 60, 0], transition: { duration: 0.75 } }
        : state === 'sad'
          ? { rotate: -8, transition: { duration: 0.6 } }
          : state === 'worried'
            ? { rotate: [10, 30, 10], transition: loop(0.9) }
            : { rotate: 0, transition: { duration: 0.5 } };
  const armR: TargetAndTransition =
    state === 'idle' && wave
      ? { rotate: [0, 102, 78, 104, 78, 100, 0], transition: { duration: 1.5, times: [0, 0.2, 0.35, 0.5, 0.65, 0.8, 1] } }
      : state === 'talking'
        ? { rotate: [0, 40, 18, 40, 0], transition: loop(2.2, { repeatDelay: 0.6 }) }
        : armL;

  const brow =
    state === 'sad'
      ? { y: 4, rotate: -14 }
      : state === 'worried'
        ? { y: -8, rotate: -16 }
        : state === 'happy' || state === 'celebrate'
          ? { y: -12, rotate: 0 }
          : state === 'sleeping'
            ? { y: 6, rotate: 0 }
            : browUp
              ? { y: -10, rotate: 0 }
              : { y: 0, rotate: 0 };

  return (
    <div className={className} role="img" aria-label={`Zlatko the chamois, ${state}`} style={{ position: 'relative', width: size, height, flex: 'none' }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax meet" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
        <defs>
          <clipPath id="zl-eyeL">
            <rect x="180" y="186" width="68" height="88" rx="32" />
          </clipPath>
          <clipPath id="zl-eyeR">
            <rect x="304" y="186" width="68" height="88" rx="32" />
          </clipPath>
          <clipPath id="zl-mouth">
            <path d="M234 288 Q276 296 318 288 Q314 346 276 348 Q238 346 234 288Z" />
          </clipPath>
        </defs>

        {/* ground shadow */}
        <motion.ellipse
          cx="276"
          cy="556"
          rx="118"
          ry="9"
          fill="rgba(23,52,61,0.1)"
          style={{ originX: 0.5, originY: 0.5 }}
          animate={state === 'celebrate' ? { scaleX: [1, 1.08, 0.55, 1, 0.85, 1], transition: loop(1.25, { repeatDelay: 0.35 }) } : state === 'happy' ? { scaleX: [1, 1.06, 0.7, 1, 0.9, 1], transition: { duration: 0.75 } } : { scaleX: 1 }}
        />

        <motion.g key={state === 'happy' ? 'hop' : 'rig'} animate={rig}>
          {/* legs */}
          <Legs />
          <g transform={MIRROR}>
            <Legs />
          </g>

          {/* arms sit behind the body, swing from the shoulder */}
          <motion.g style={{ originX: 0.82, originY: 0.08 }} animate={armL}>
            <Arm />
          </motion.g>
          <g transform={MIRROR}>
            <motion.g style={{ originX: 0.82, originY: 0.08 }} animate={armR}>
              <Arm />
            </motion.g>
          </g>

          {/* body squashes from the feet */}
          <motion.g style={{ originX: 0.5, originY: 1 }} animate={body}>
            {/* one hard shadow: a crescent along the bottom only */}
            <ellipse cx="276" cy="404" rx="182" ry="104" fill={C.furShade} />
            <ellipse cx="276" cy="388" rx="182" ry="104" fill={C.fur} />
            <path d="M190 476 Q196 380 276 378 Q356 380 362 476 Q320 498 276 498 Q232 498 190 476Z" fill={C.light} />

            {/* head moves on its own, pivots at the neck */}
            <motion.g style={{ originX: 0.5, originY: 0.92 }} animate={head}>
              {/* ears */}
              <motion.g style={{ originX: 0.9, originY: 0.75 }} animate={ear}>
                <Ear />
              </motion.g>
              <g transform={MIRROR}>
                <motion.g style={{ originX: 0.9, originY: 0.75 }} animate={ear}>
                  <Ear />
                </motion.g>
              </g>
              {/* horns */}
              <Horn />
              <g transform={MIRROR}>
                <Horn />
              </g>
              {state === 'celebrate' && (
                <>
                  <HornGlint />
                  <g transform={MIRROR}>
                    <HornGlint delay={0.15} />
                  </g>
                </>
              )}

              <ellipse cx="276" cy="226" rx="144" ry="134" fill={C.fur} />

              {/* brows */}
              <motion.g style={{ originX: 0.5, originY: 0.5 }} animate={brow} transition={{ type: 'spring', stiffness: 300, damping: 16 }}>
                <path d="M186 158 Q213 144 240 156" stroke={C.furShade} strokeWidth="11" strokeLinecap="round" fill="none" />
              </motion.g>
              <g transform={MIRROR}>
                <motion.g style={{ originX: 0.5, originY: 0.5 }} animate={brow} transition={{ type: 'spring', stiffness: 300, damping: 16 }}>
                  <path d="M186 158 Q213 144 240 156" stroke={C.furShade} strokeWidth="11" strokeLinecap="round" fill="none" />
                </motion.g>
              </g>

              {/* eyes */}
              <Eye side="L" kind={eyes} blink={blink} pupil={pupil} state={state} />
              <Eye side="R" kind={eyes} blink={blink} pupil={pupil} state={state} />

              {/* cheeks only when beaming */}
              {(state === 'happy' || state === 'celebrate') && (
                <>
                  <ellipse cx="186" cy="290" rx="18" ry="10" fill={C.cheek} />
                  <ellipse cx="366" cy="290" rx="18" ry="10" fill={C.cheek} />
                </>
              )}

              {/* muzzle: one hard shadow underneath */}
              <ellipse cx="276" cy="306" rx="58" ry="46" fill={C.furShade} />
              <ellipse cx="276" cy="298" rx="58" ry="44" fill={C.light} />
              <path d="M252 258 Q276 248 300 258 Q302 272 284 282 Q276 286 268 282 Q250 272 252 258Z" fill={C.nose} />
              <MouthShape kind={mouth} />

              {state === 'worried' && (
                <motion.path
                  d="M420 150 Q432 172 432 182 A12 12 0 0 1 408 182 Q408 172 420 150Z"
                  fill="#8fd0e8"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [-6, 0, 18, 26], transition: loop(1.8, { ease: 'easeIn' }) }}
                />
              )}
              {cos?.kind === 'hat' && <AlpineHat colors={cos.colors} />}
            </motion.g>

            {cos?.kind === 'scarf' && <Scarf colors={cos.colors} pattern={cos.id} />}
          </motion.g>
        </motion.g>
      </svg>

      {/* sleeping z's */}
      <AnimatePresence>
        {state === 'sleeping' &&
          [0, 1, 2].map((i) => (
            <motion.span
              key={i}
              style={{ position: 'absolute', left: `${70 + i * 6}%`, top: `${14 - i * 7}%`, font: `800 ${Math.max(10, size * (0.07 + i * 0.022))}px var(--font-display, sans-serif)`, color: '#7aa8b0' }}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: [0, 1, 0], y: [8, -4, -16], transition: loop(2.4, { delay: i * 0.7, ease: 'easeOut' }) }}
              exit={{ opacity: 0 }}
            >
              z
            </motion.span>
          ))}
      </AnimatePresence>
    </div>
  );
}

/* ---------- parts (drawn for the viewer's left side; the right side is mirrored) ---------- */

function Legs() {
  return (
    <g>
      <rect x="198" y="470" width="56" height="74" rx="22" fill={C.furShade} />
      <rect x="196" y="528" width="60" height="28" rx="12" fill={C.hoof} />
      <rect x="224" y="532" width="4" height="24" fill={C.furShade} />
    </g>
  );
}

function Arm() {
  return (
    <g>
      <ellipse cx="80" cy="440" rx="22" ry="17" transform="rotate(25 80 440)" fill={C.hoof} />
      <ellipse cx="108" cy="382" rx="36" ry="64" transform="rotate(25 108 382)" fill={C.fur} />
      <ellipse cx="128" cy="336" rx="22" ry="20" fill={C.fur} />
    </g>
  );
}

function Ear() {
  return (
    <g>
      <path d="M176 150 Q128 104 106 118 Q96 150 150 196Z" fill={C.fur} />
      <path d="M164 156 Q128 124 116 130 Q114 152 150 180Z" fill={C.furShade} />
    </g>
  );
}

const HORN = 'M200 132 C192 92 182 52 154 40 C138 34 128 44 134 60';

function Horn() {
  return (
    <g>
      <path d={HORN} stroke={C.hornShade} strokeWidth="26" strokeLinecap="round" fill="none" transform="translate(7 2)" />
      <path d={HORN} stroke={C.horn} strokeWidth="26" strokeLinecap="round" fill="none" />
    </g>
  );
}

function HornGlint({ delay = 0 }: { delay?: number }) {
  return (
    <motion.path
      d="M180 96 C176 80 170 66 160 58"
      stroke="#fff6d2"
      strokeWidth="8"
      strokeLinecap="round"
      fill="none"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 0], transition: loop(1.25, { delay, repeatDelay: 0.35 }) }}
    />
  );
}

function Eye({ side, kind, blink, pupil, state }: { side: 'L' | 'R'; kind: Eyes; blink: boolean; pupil: { x: number; y: number }; state: ZlatkoState }) {
  const x = side === 'L' ? 180 : 304;
  const cx = x + 34;
  if (kind === 'happy') {
    return <path d={`M${cx - 26} 244 Q${cx} 206 ${cx + 26} 244`} stroke={C.dark} strokeWidth="13" strokeLinecap="round" fill="none" />;
  }
  if (kind === 'closed') {
    return <path d={`M${cx - 26} 236 Q${cx} 256 ${cx + 26} 236`} stroke={C.dark} strokeWidth="11" strokeLinecap="round" fill="none" />;
  }
  const big = state === 'worried';
  return (
    <g clipPath={`url(#zl-eye${side})`}>
      <rect x={x} y="186" width="68" height="88" rx="32" fill={C.light} />
      <motion.g animate={{ x: pupil.x, y: pupil.y }} transition={{ type: 'spring', stiffness: 220, damping: 18 }}>
        <ellipse cx={cx + (side === 'L' ? 3 : -3)} cy="234" rx={big ? 18 : 21} ry={big ? 22 : 26} fill={C.dark} />
        <circle cx={cx + (side === 'L' ? 11 : 5)} cy="222" r="7.5" fill="#fff" />
      </motion.g>
      {/* eyelid: fur coloured, drops from the top to blink; sits a little lower when sad */}
      <motion.rect
        x={x - 4}
        y="180"
        width="76"
        height="100"
        fill={C.fur}
        style={{ originY: 0 }}
        initial={false}
        animate={{ scaleY: blink ? 1 : state === 'sad' ? 0.3 : 0 }}
        transition={{ duration: blink ? 0.07 : 0.1 }}
      />
    </g>
  );
}

function MouthShape({ kind }: { kind: Mouth }) {
  const stroke = { stroke: C.dark, strokeWidth: 9, strokeLinecap: 'round' as const, fill: 'none' };
  let el: React.ReactNode;
  switch (kind) {
    case 'grin':
    case 'open':
      el = (
        <g>
          <path d="M234 288 Q276 296 318 288 Q314 346 276 348 Q238 346 234 288Z" fill={C.dark} />
          <g clipPath="url(#zl-mouth)">
            <ellipse cx="276" cy="346" rx="30" ry="18" fill={C.tongue} />
          </g>
        </g>
      );
      if (kind === 'open') el = <g transform="translate(276 288) scale(0.86 1.08) translate(-276 -288)">{el}</g>;
      break;
    case 'half':
      el = <path d="M250 292 Q276 296 302 292 Q298 318 276 320 Q254 318 250 292Z" fill={C.dark} />;
      break;
    case 'o':
      el = <ellipse cx="276" cy="306" rx="12" ry="14" fill={C.dark} />;
      break;
    case 'frown':
      el = <path d="M248 316 Q276 296 304 316" {...stroke} />;
      break;
    case 'wavy':
      el = <path d="M244 310 q8 -9 16 0 t16 0 t16 0 t16 0" {...stroke} strokeWidth={8} />;
      break;
    case 'sleep':
      el = <path d="M264 306 Q276 312 288 306" {...stroke} strokeWidth={7} />;
      break;
    default:
      el = <path d="M242 294 Q276 318 310 294" {...stroke} />;
  }
  return (
    <motion.g key={kind} initial={{ scale: 0.8, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.08 }} style={{ originX: 0.5, originY: 0.3 }}>
      {el}
    </motion.g>
  );
}

/** Scarf wrapped around the neck line. */
function Scarf({ colors, pattern }: { colors: [string, string, string]; pattern: string }) {
  const [base, shadow, accent] = colors;
  return (
    <g>
      <path d="M184 372 C178 402 178 430 186 456 L222 452 C216 428 216 402 222 378Z" fill={shadow} />
      <path d="M186 456 L222 452 L224 466 L186 470Z" fill={base} />
      <path d="M138 340 Q276 392 414 340 L420 376 Q276 432 132 376Z" fill={base} />
      <path d="M132 376 Q276 432 420 376 L418 362 Q276 416 134 362Z" fill={shadow} />
      {pattern === 'scarf-tricolor' && <path d="M136 354 Q276 408 416 354 L418 366 Q276 420 134 366Z" fill={accent} />}
      {pattern === 'scarf-nagelj' &&
        [178, 228, 276, 324, 374].map((x, i) => (
          <g key={x} transform={`translate(${x} ${372 + (i === 2 ? 14 : i === 1 || i === 3 ? 10 : 0)})`}>
            <circle r="9" fill={accent} />
            <circle r="3.6" fill="#d93b3f" />
          </g>
        ))}
      {pattern !== 'scarf-tricolor' && pattern !== 'scarf-nagelj' && <path d="M160 360 Q276 404 392 360" stroke={accent} strokeWidth="5" strokeDasharray="2 16" strokeLinecap="round" fill="none" opacity="0.9" />}
      <ellipse cx="206" cy="380" rx="24" ry="20" fill={base} />
      <ellipse cx="210" cy="384" rx="12" ry="9" fill={shadow} />
    </g>
  );
}

/** Small alpine hat sitting between the horns. */
function AlpineHat({ colors }: { colors: [string, string, string] }) {
  const [base, shadow, accent] = colors;
  return (
    <g>
      <path d="M276 30 C312 30 322 64 324 92 L228 92 C230 64 240 30 276 30Z" fill={base} />
      <path d="M276 30 C312 30 322 64 324 92 L296 92 C300 64 296 40 276 30Z" fill={shadow} />
      <rect x="228" y="76" width="96" height="15" fill={accent} />
      <ellipse cx="276" cy="94" rx="74" ry="14" fill={base} />
      <path d="M202 94 a74 14 0 0 0 148 0 a74 9 0 0 1 -148 0Z" fill={shadow} />
      <path d="M314 78 C338 56 352 30 348 8 C334 26 322 52 310 74Z" fill="#ffffff" />
    </g>
  );
}
