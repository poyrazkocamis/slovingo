/**
 * Supporting cast: the people you meet in Maribor. v2 design from art/concepts/cast-concept.png:
 * big round heads, tiny full bodies, stubby legs, dark dot eyes with a shine, round cheek patches, no outlines,
 * every colour = base + one shadow tone. Each person has ONE attitude carried by pose + prop:
 *   Nika: upbeat, waves (backpack)        Gregor: proud, eyes closed, loaf held up like a trophy
 *   Marta: nosy, hand cupped to mouth     Luka: laid-back, half-lidded, thumbs up
 * Rig: body (breathes), head (bobs/tilts), eyes (blink), mouth (talk flaps), arms (pose per state).
 */
import { motion, type Transition } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import type { CastId } from './names';

export type CastState = 'idle' | 'talking' | 'happy' | 'sad';

const EYE = '#232d36';
const MOUTH = '#2e2730';
const TONGUE = '#ff7b7b';
const SHOE = '#3b3f48';

const loop = (duration: number, extra: Transition = {}): Transition => ({ duration, repeat: Infinity, ease: 'easeInOut', ...extra });
const fill = { transformBox: 'fill-box' as const };
const view = { transformBox: 'view-box' as const };
const pivot = (x: number, y: number) => ({ ...view, originX: `${x}px`, originY: `${y}px` }) as never;

type Eyes = 'open' | 'arc' | 'content' | 'half' | 'squint';
type Mouth = 'smile' | 'grin' | 'open' | 'frown' | 'smirk' | 'flat';
type Brows = 'neutral' | 'up' | 'sad' | 'raised';

interface Skin {
  skin: string;
  shade: string;
  cheek: string;
  brow: string;
}

const BROW_D: Record<Brows, [string, string]> = {
  neutral: ['M60 53 Q67 50 74 53', 'M86 53 Q93 50 100 53'],
  up: ['M60 49 Q67 44 74 49', 'M86 49 Q93 44 100 49'],
  sad: ['M60 54 Q67 54 73 49', 'M87 49 Q93 54 100 54'],
  raised: ['M60 54 Q67 51 74 54', 'M86 49 Q93 43 100 48'],
};

/** Shared face: eyes, brows, cheeks, mouth. Head circle is (80,62) r40. */
function Face({ s, eyes, mouth, brows, blink }: { s: Skin; eyes: Eyes; mouth: Mouth; brows: Brows; blink: boolean }) {
  const eye = (cx: number, kind: Eyes) => {
    if (kind === 'arc') return <path key={cx} d={`M${cx - 6} 69 Q${cx} 60 ${cx + 6} 69`} stroke={EYE} strokeWidth="3.6" strokeLinecap="round" fill="none" />;
    if (kind === 'content') return <path key={cx} d={`M${cx - 6} 65 Q${cx} 71 ${cx + 6} 65`} stroke={EYE} strokeWidth="3.4" strokeLinecap="round" fill="none" />;
    const half = kind === 'half';
    return (
      <motion.g key={cx} style={{ ...fill, originY: 0.5 }} animate={{ scaleY: blink ? 0.1 : 1 }} transition={{ duration: 0.06 }}>
        <ellipse cx={cx} cy="66" rx="5.6" ry="6.6" fill={EYE} />
        <circle cx={cx + 1.8} cy="63.4" r="2" fill="#fff" />
        {half && (
          <>
            <path d={`M${cx - 7} 66.5 A7 8 0 0 1 ${cx + 7} 66.5 Z`} fill={s.skin} />
            <path d={`M${cx - 6.5} 66.5 H${cx + 6.5}`} stroke={EYE} strokeWidth="2.6" strokeLinecap="round" />
          </>
        )}
      </motion.g>
    );
  };
  const [bl, br] = BROW_D[brows];
  return (
    <g>
      <circle cx="54" cy="79" r="7.5" fill={s.cheek} />
      <circle cx="106" cy="79" r="7.5" fill={s.cheek} />
      {eyes === 'squint' ? (
        <>
          {eye(67, 'half')}
          {eye(93, 'open')}
        </>
      ) : (
        <>
          {eye(67, eyes)}
          {eye(93, eyes)}
        </>
      )}
      <motion.path d={bl} animate={{ d: bl }} stroke={s.brow} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      <motion.path d={br} animate={{ d: br }} stroke={s.brow} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      {mouth === 'grin' ? (
        <g>
          <path d="M68 78 Q80 81 92 78 Q91 94 80 95 Q69 94 68 78Z" fill={MOUTH} />
          <path d="M70 79 Q80 81.6 90 79 L89.6 82.4 Q80 84.4 70.4 82.4Z" fill="#fff" />
          <path d="M73 91 Q80 86 87 91 Q84 95 80 95 Q76 95 73 91Z" fill={TONGUE} />
        </g>
      ) : mouth === 'open' ? (
        <g>
          <path d="M73 80 Q80 82 87 80 Q86.5 91 80 91.5 Q73.5 91 73 80Z" fill={MOUTH} />
          <path d="M75.5 88.5 Q80 85.5 84.5 88.5 Q82.5 91.5 80 91.5 Q77.5 91.5 75.5 88.5Z" fill={TONGUE} />
        </g>
      ) : mouth === 'frown' ? (
        <path d="M72 89 Q80 82 88 89" stroke={MOUTH} strokeWidth="3.4" strokeLinecap="round" fill="none" />
      ) : mouth === 'smirk' ? (
        <path d="M71 83 Q81 90 90 80" stroke={MOUTH} strokeWidth="3.4" strokeLinecap="round" fill="none" />
      ) : mouth === 'flat' ? (
        <path d="M74 85 Q80 87 86 85" stroke={MOUTH} strokeWidth="3.4" strokeLinecap="round" fill="none" />
      ) : (
        <path d="M71 82 Q80 90 89 82" stroke={MOUTH} strokeWidth="3.4" strokeLinecap="round" fill="none" />
      )}
    </g>
  );
}

/** Standard little body: torso + legs + shoes. */
function Body({ top, topShade, legs, legsShade, skirt }: { top: string; topShade: string; legs: string; legsShade: string; skirt?: boolean }) {
  return (
    <g>
      <rect x="63" y="136" width="13" height="26" rx="6.5" fill={legsShade} />
      <rect x="84" y="136" width="13" height="26" rx="6.5" fill={legs} />
      <ellipse cx="68" cy="163" rx="9" ry="5.5" fill={SHOE} />
      <ellipse cx="93" cy="163" rx="9" ry="5.5" fill={SHOE} />
      {skirt ? (
        <>
          <path d="M60 98 C50 104 44 140 50 148 L110 148 C116 140 110 104 100 98Z" fill={top} />
          <path d="M100 98 C110 104 116 140 110 148 L98 148 C106 136 104 112 92 100Z" fill={topShade} />
        </>
      ) : (
        <>
          <path d="M60 98 C50 102 48 138 54 144 L106 144 C112 138 110 102 100 98Z" fill={top} />
          <path d="M100 98 C110 102 112 138 106 144 L96 144 C102 132 102 110 92 100Z" fill={topShade} />
        </>
      )}
    </g>
  );
}

/** An arm hanging from a shoulder; `to` = hand position. */
function Arm({ from, to, sleeve, hand, width = 11 }: { from: [number, number]; to: [number, number]; sleeve: string; hand: string; width?: number }) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  return (
    <g>
      <path d={`M${x1} ${y1} Q${(x1 + x2) / 2 + (x2 < x1 ? -3 : 3)} ${(y1 + y2) / 2} ${x2} ${y2}`} stroke={sleeve} strokeWidth={width} strokeLinecap="round" fill="none" />
      <circle cx={x2} cy={y2} r={width * 0.55} fill={hand} />
    </g>
  );
}

function HeadBase({ s }: { s: Skin }) {
  return (
    <g>
      <circle cx="40" cy="66" r="7" fill={s.skin} />
      <circle cx="120" cy="66" r="7" fill={s.shade} />
      <circle cx="80" cy="62" r="40" fill={s.shade} />
      <path d="M80 22 A40 40 0 0 0 46 83 C62 92 92 88 112 66 C114 40 98 22 80 22Z" fill={s.skin} />
    </g>
  );
}

interface Rig {
  state: CastState;
  open: boolean;
  blink: boolean;
}

// ---------------------------------------------------------------- Nika
const NIKA: Skin = { skin: '#f9dcc4', shade: '#ecc3a3', cheek: '#f4a27f', brow: '#5a3426' };
function Nika({ state, open, blink }: Rig) {
  const hair = '#6b4131';
  const hairShade = '#54301f';
  const wave = state === 'happy' || state === 'talking' || state === 'idle';
  return (
    <>
      {/* backpack behind */}
      <rect x="44" y="102" width="72" height="40" rx="14" fill="#5e6b75" />
      <Body top="#19b3b1" topShade="#0f8f8d" legs="#41536b" legsShade="#334257" />
      {/* straps */}
      <path d="M62 101 L60 136 M98 101 L100 136" stroke="#46525b" strokeWidth="5" strokeLinecap="round" />
      <Arm from={[101, 108]} to={[108, 134]} sleeve="#0f8f8d" hand={NIKA.shade} />
      <motion.g style={{ ...fill, originY: 1 }} animate={{ rotate: state === 'sad' ? -4 : [0, 2, 0, -2, 0], y: state === 'sad' ? 3 : 0 }} transition={state === 'sad' ? { duration: 0.4 } : loop(4)}>
        {/* hair back + bun */}
        <circle cx="100" cy="24" r="13" fill={hairShade} />
        <path d="M38 64 C36 30 58 18 80 18 C104 18 124 32 122 66 L122 92 C118 98 110 98 106 92 L106 60 L54 60 L54 96 C50 102 40 102 38 96Z" fill={hair} />
        <HeadBase s={NIKA} />
        <Face s={NIKA} blink={blink} eyes={state === 'happy' ? 'arc' : 'open'} brows={state === 'sad' ? 'sad' : state === 'happy' ? 'up' : 'neutral'} mouth={state === 'happy' ? 'grin' : state === 'sad' ? 'frown' : state === 'talking' && open ? 'open' : 'smile'} />
        {/* swept fringe (asymmetric) */}
        <path d="M40 58 C40 32 60 20 82 20 C104 20 120 32 120 52 C108 44 92 40 80 30 C72 44 56 54 40 58Z" fill={hair} />
        <path d="M80 30 C92 40 108 44 120 52 C120 42 116 34 108 28 C98 26 88 26 80 30Z" fill={hairShade} />
        <circle cx="40" cy="74" r="2.6" fill="#ffbd2e" />
      </motion.g>
      {/* waving arm */}
      {wave ? (
        <motion.g style={pivot(59, 108)} animate={{ rotate: state === 'happy' ? [0, -16, 6, -16, 0] : state === 'talking' ? [0, -8, 0] : [0, 0, -12, 4, -12, 0, 0] }} transition={state === 'happy' ? loop(0.9) : state === 'talking' ? loop(1.4) : loop(5, { times: [0, 0.6, 0.68, 0.76, 0.84, 0.92, 1] })}>
          <Arm from={[59, 108]} to={[34, 84]} sleeve="#19b3b1" hand={NIKA.skin} />
        </motion.g>
      ) : (
        <Arm from={[59, 108]} to={[52, 134]} sleeve="#19b3b1" hand={NIKA.skin} />
      )}
    </>
  );
}

// ---------------------------------------------------------------- Gregor
const GREGOR: Skin = { skin: '#f6d2b0', shade: '#e6b78f', cheek: '#f09a78', brow: '#8a5634' };
function Gregor({ state, open, blink }: Rig) {
  const raised = state !== 'sad';
  const eyes: Eyes = state === 'happy' ? 'arc' : state === 'idle' ? 'content' : 'open';
  return (
    <>
      <Body top="#f4f1ea" topShade="#ddd6c8" legs="#5c6670" legsShade="#4a535c" />
      {/* belly + apron */}
      <path d="M56 104 C46 120 50 146 64 146 L96 146 C110 146 114 120 104 104Z" fill="#ff5a5f" />
      <path d="M104 104 C114 120 110 146 96 146 L90 146 C102 136 104 118 96 104Z" fill="#e0434a" />
      <path d="M62 104 L66 96 M98 104 L94 96" stroke="#e0434a" strokeWidth="3.2" strokeLinecap="round" />
      <Arm from={[58, 108]} to={[50, 132]} sleeve="#ddd6c8" hand={GREGOR.shade} width={12} />
      <motion.g style={{ ...fill, originY: 1 }} animate={{ rotate: state === 'idle' ? -5 : state === 'sad' ? 3 : [0, -2, 0], y: state === 'sad' ? 3 : 0 }} transition={state === 'talking' ? loop(1.2) : { type: 'spring', stiffness: 160, damping: 14 }}>
        <path d="M40 70 C38 56 44 46 54 44 L106 44 C116 46 122 56 120 70 L114 70 L114 56 L46 56 L46 70Z" fill="#7a4a2c" />
        <HeadBase s={GREGOR} />
        <Face s={GREGOR} blink={blink} eyes={eyes} brows={state === 'sad' ? 'sad' : state === 'idle' ? 'raised' : 'up'} mouth={state === 'happy' ? 'grin' : state === 'sad' ? 'frown' : state === 'talking' && open ? 'open' : 'smile'} />
        {/* big handlebar moustache: lifts when talking */}
        <motion.path
          d="M80 76 C72 70 60 70 54 78 C52 82 48 82 46 78 C46 88 58 90 66 86 C72 84 76 82 80 80 C84 82 88 84 94 86 C102 90 114 88 114 78 C112 82 108 82 106 78 C100 70 88 70 80 76Z"
          fill="#a8673a"
          animate={{ y: state === 'talking' && open ? -2.5 : 0 }}
          transition={{ duration: 0.08 }}
        />
        {/* toque */}
        <path d="M50 34 C36 30 36 6 54 6 C58 -8 78 -10 84 2 C94 -10 116 -4 112 10 C128 12 126 34 110 34Z" fill="#f4f1ea" />
        <path d="M112 10 C128 12 126 34 110 34 L98 34 C110 28 114 20 112 10Z" fill="#ddd6c8" />
        <rect x="46" y="28" width="68" height="16" rx="7" fill="#f4f1ea" />
        <rect x="46" y="38" width="68" height="6" rx="3" fill="#ddd6c8" />
      </motion.g>
      {/* loaf arm */}
      <motion.g
        style={pivot(102, 108)}
        animate={raised ? { rotate: state === 'happy' ? [0, -10, 4, -10, 0] : [0, -3, 0], y: 0 } : { rotate: 118, y: 0 }}
        transition={state === 'happy' ? loop(0.8) : raised ? loop(2.4) : { type: 'spring', stiffness: 140, damping: 14 }}
      >
        <Arm from={[102, 108]} to={[122, 74]} sleeve="#f4f1ea" hand={GREGOR.skin} width={12} />
        <g transform="rotate(-14 126 62)">
          <ellipse cx="126" cy="62" rx="20" ry="11" fill="#e0930a" />
          <path d="M106 60 C108 52 118 48 128 49 C138 50 145 55 146 62 C136 56 118 55 106 60Z" fill="#ffbd2e" />
          <path d="M116 55 l4 6 M125 53 l4 6 M134 54 l4 6" stroke="#c97a06" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      </motion.g>
    </>
  );
}

// ---------------------------------------------------------------- Marta
const MARTA: Skin = { skin: '#f8dcc8', shade: '#e9c2a7', cheek: '#f3a08f', brow: '#9aa0a3' };
function Marta({ state, open, blink }: Rig) {
  const whisper = state === 'idle' || state === 'talking';
  return (
    <g transform="translate(80 170) scale(0.93) translate(-80 -170)">
      <Body top="#ff5a5f" topShade="#e0434a" legs="#f0cdb5" legsShade="#ddb69c" skirt />
      {[
        [64, 122],
        [86, 136],
        [70, 140],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="#fff" />
      ))}
      {/* cardigan collar */}
      <path d="M66 98 L80 112 L94 98Z" fill="#fff1db" />
      <Arm from={[101, 108]} to={[106, 132]} sleeve="#e0434a" hand={MARTA.shade} />
      {!whisper && <Arm from={[59, 108]} to={[52, 132]} sleeve="#ff5a5f" hand={MARTA.skin} />}
      {/* leans in to gossip */}
      <motion.g
        style={{ ...fill, originY: 1 }}
        animate={whisper ? { rotate: [6, 8, 6], x: 2 } : state === 'sad' ? { rotate: -3, x: 0, y: 3 } : { rotate: [0, -4, 4, 0], x: 0 }}
        transition={whisper ? loop(2.2) : state === 'happy' ? loop(0.8) : { duration: 0.4 }}
      >
        <circle cx="80" cy="20" r="14" fill="#a9aeab" />
        <path d="M38 70 C34 36 56 22 80 22 C104 22 126 36 122 70 L114 74 L46 74Z" fill="#c9ccc9" />
        <HeadBase s={MARTA} />
        <Face
          s={MARTA}
          blink={blink}
          eyes={state === 'happy' ? 'arc' : whisper ? 'squint' : 'open'}
          brows={state === 'sad' ? 'sad' : whisper ? 'raised' : 'up'}
          mouth={state === 'happy' ? 'grin' : state === 'sad' ? 'frown' : state === 'talking' && open ? 'open' : 'smirk'}
        />
        <path d="M42 56 C44 34 60 24 80 24 C100 24 116 34 118 56 C108 44 96 38 80 38 C64 38 52 44 42 56Z" fill="#c9ccc9" />
        <path d="M80 24 C100 24 116 34 118 56 C112 46 102 38 90 36Z" fill="#a9aeab" />
        {/* round glasses */}
        <g stroke="#7a5a48" strokeWidth="2.4" fill="none">
          <circle cx="67" cy="66" r="10" />
          <circle cx="93" cy="66" r="10" />
          <path d="M77 65 Q80 62.5 83 65 M57 64 L46 61 M103 64 L114 61" />
        </g>
      </motion.g>
      {/* hand cupped to the mouth */}
      {whisper && (
        <motion.g style={pivot(59, 108)} animate={{ rotate: [0, -3, 0] }} transition={loop(2.2)}>
          <Arm from={[59, 108]} to={[58, 86]} sleeve="#ff5a5f" hand={MARTA.skin} />
          <ellipse cx="60" cy="83" rx="6" ry="8" fill={MARTA.skin} />
        </motion.g>
      )}
    </g>
  );
}

// ---------------------------------------------------------------- Luka
const LUKA: Skin = { skin: '#d9a07a', shade: '#c2855d', cheek: '#e0806a', brow: '#2e211b' };
function Luka({ state, open, blink }: Rig) {
  const thumbs = state === 'happy';
  return (
    <>
      <Body top="#5a9cf0" topShade="#3f80d6" legs="#5c6670" legsShade="#4a535c" />
      <path d="M68 98 L80 108 L92 98Z" fill="#3f80d6" />
      <rect x="88" y="112" width="12" height="6" rx="2" fill="#ffbd2e" />
      {/* hands in pockets unless giving a thumbs up */}
      <Arm from={[101, 106]} to={[104, 128]} sleeve="#3f80d6" hand="#3f80d6" />
      <motion.g style={{ ...fill, originY: 1 }} animate={{ rotate: state === 'sad' ? -4 : state === 'happy' ? [0, -3, 0] : -3, y: state === 'sad' ? 3 : 0 }} transition={state === 'happy' ? loop(1) : { type: 'spring', stiffness: 120, damping: 14 }}>
        <path d="M40 70 C38 54 46 46 56 44 L104 44 C114 46 122 54 120 70 L114 70 L114 56 L46 56 L46 70Z" fill="#2e211b" />
        <HeadBase s={LUKA} />
        {/* beard */}
        <path d="M42 66 C42 92 58 104 80 104 C102 104 118 92 118 66 C112 80 104 88 98 90 C92 84 68 84 62 90 C56 88 48 80 42 66Z" fill="#3a2a22" />
        <Face s={LUKA} blink={blink} eyes={state === 'happy' ? 'squint' : 'half'} brows={state === 'sad' ? 'sad' : state === 'happy' ? 'raised' : 'neutral'} mouth={state === 'happy' ? 'grin' : state === 'sad' ? 'frown' : state === 'talking' && open ? 'open' : 'smirk'} />
        {/* cap */}
        <path d="M40 40 C40 16 60 8 80 8 C100 8 120 16 120 40Z" fill="#3a8ef0" />
        <path d="M120 40 C120 20 106 10 92 8 C106 16 110 28 110 40Z" fill="#2568c4" />
        <path d="M36 38 H124 C126 38 127 44 124 46 C104 52 56 52 36 46 C33 44 34 38 36 38Z" fill="#1f3a52" />
        <path d="M74 18 L80 13 L86 18 L84 27 L76 27Z" fill="#ffbd2e" />
      </motion.g>
      {thumbs ? (
        <motion.g style={pivot(59, 106)} initial={{ rotate: 30 }} animate={{ rotate: [0, -6, 0] }} transition={loop(1)}>
          <Arm from={[59, 106]} to={[40, 96]} sleeve="#5a9cf0" hand={LUKA.skin} width={11} />
          <rect x="37" y="83" width="6" height="12" rx="3" fill={LUKA.skin} />
          <circle cx="40" cy="97" r="7" fill={LUKA.skin} />
          <path d="M35 97 H45 M35 100.5 H45" stroke={LUKA.shade} strokeWidth="1.6" strokeLinecap="round" />
        </motion.g>
      ) : (
        <Arm from={[59, 106]} to={[56, 128]} sleeve="#5a9cf0" hand="#5a9cf0" />
      )}
    </>
  );
}

const RIGS: Record<CastId, (r: Rig) => ReactNode> = { nika: Nika, gregor: Gregor, marta: Marta, luka: Luka };

interface Props {
  who: CastId;
  state?: CastState;
  size?: number;
  className?: string;
}

export function CastRig({ who, state = 'idle', size = 120, className }: Props) {
  const [blink, setBlink] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    let t: ReturnType<typeof setTimeout>;
    const go = () => {
      t = setTimeout(() => {
        if (!alive) return;
        setBlink(true);
        setTimeout(() => alive && setBlink(false), 130);
        go();
      }, 2000 + Math.random() * 3000);
    };
    go();
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    if (state !== 'talking') {
      setOpen(false);
      return;
    }
    let alive = true;
    let t: ReturnType<typeof setTimeout>;
    const flap = () => {
      setOpen((o) => !o);
      t = setTimeout(() => alive && flap(), 90 + Math.random() * 110);
    };
    flap();
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [state]);

  const Rig = RIGS[who];
  return (
    <svg className={className} width={size} height={size * (170 / 160)} viewBox="0 0 160 170" role="img" aria-label={who} style={{ overflow: 'visible' }}>
      <ellipse cx="80" cy="166" rx="30" ry="4" fill="rgba(23,52,61,0.12)" />
      <motion.g
        key={state}
        style={{ ...fill, originY: 1 }}
        animate={state === 'happy' ? { y: [0, -10, 0, -5, 0], scaleY: 1, transition: { duration: 0.7 } } : { y: 0, scaleY: [1, 1.015, 1], transition: loop(2.6) }}
      >
        <Rig state={state} open={open} blink={blink} />
      </motion.g>
    </svg>
  );
}
