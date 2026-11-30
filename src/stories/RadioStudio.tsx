/**
 * The radio studio: Zlatko behind his desk, with a boom mic, a little mixer, the episode script and a mug.
 * Flat vector art in the app's construction rules: rounded geometry, base + shadow + highlight per colour,
 * no outlines, no gradients. Laid out on a fixed 375 × 270 stage that the parent scales (`scale`).
 *
 * Layers, back to front: wall (SVG) → Zlatko (the rigged component) → desk, gear and mic (SVG) → the
 * guest's round speech bubble with sound bars (HTML, uses the cast sprites via HeadAvatar).
 */
import { AnimatePresence, motion } from 'motion/react';
import type { CastId } from '../characters/names';
import { HeadAvatar } from '../characters/HeadAvatar';
import { Zlatko, type ZlatkoState } from '../characters/Zlatko';
import type { VoiceId } from '../lib/voices';
import s from './RadioStudio.module.css';

export const STAGE_W = 375;
export const STAGE_H = 270;

interface Props {
  /** Audio is playing: the on-air lamp, the mic head and the mixer meters light up. */
  onAir: boolean;
  host: ZlatkoState;
  hostVoices?: VoiceId[];
  cosmetic?: string | null;
  /** The guest whose line is playing (null hides the bubble). */
  guest: CastId | null;
  guestSpeaking: boolean;
  scale?: number;
}

export function RadioStudio({ onAir, host, hostVoices, cosmetic, guest, guestSpeaking, scale = 1 }: Props) {
  return (
    <div className={s.frame} style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
      <div className={s.stage} style={{ transform: `scale(${scale})` }} data-on-air={onAir ? '1' : '0'}>
        <Wall onAir={onAir} />
        <div className={s.host}>
          <Zlatko state={host} size={172} cosmetic={cosmetic} voices={hostVoices} />
        </div>
        <Desk onAir={onAir} />
        <AnimatePresence>
          {guest && (
            <motion.div
              key={guest}
              className={s.guest}
              data-guest={guest}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            >
              <span className={s.bubble}>
                <span className={s.face}>
                  <HeadAvatar who={guest} speaking={guestSpeaking} size={70} />
                </span>
              </span>
              <span className={s.tail} aria-hidden />
              <SoundBars on={guestSpeaking} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Three chunky bars that bounce while the guest talks (CSS keyframes, rest as short pills). */
export function SoundBars({ on, plain }: { on: boolean; plain?: boolean }) {
  return (
    <span className={`${s.bars} ${plain ? s.plain : ''} ${on ? s.barsOn : ''}`} aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

function Wall({ onAir }: { onAir: boolean }) {
  return (
    <svg className={s.layer} viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} aria-hidden>
      {/* wall + skirting */}
      <rect width={STAGE_W} height={STAGE_H} fill="var(--soca-light)" />
      <rect y="150" width={STAGE_W} height="120" fill="#b3e9e4" />
      {/* foam panels, left: three rows of soft tiles, each with a shadow edge and a highlight */}
      {[0, 1].map((r) =>
        [0, 1, 2].map((c) => {
          const x = 12 + c * 30;
          const y = 112 + r * 30;
          return (
            <g key={`${r}-${c}`}>
              <rect x={x} y={y + 3} width="26" height="25" rx="7" fill="#7fd3cd" />
              <rect x={x} y={y} width="26" height="25" rx="7" fill="#9fe3dd" />
              <rect x={x + 5} y={y + 4} width="10" height="4" rx="2" fill="#c6f1ee" />
            </g>
          );
        }),
      )}
      {/* Triglav poster, right: three snowy peaks, blue sky, a little gold sun */}
      <g transform="translate(286 22)">
        <rect x="0" y="3" width="72" height="62" rx="10" fill="var(--sea-shadow)" />
        <rect x="0" y="0" width="72" height="62" rx="10" fill="#fff" />
        <rect x="5" y="5" width="62" height="52" rx="6" fill="var(--sea-light)" />
        <circle cx="54" cy="18" r="6" fill="var(--gold)" />
        <path d="M5 50 L22 26 L30 35 L37 20 L46 33 L52 27 L67 46 L67 57 L5 57Z" fill="var(--sea)" />
        <path d="M33 25.5 L37 20 L41.3 26.3 L38.5 28 L36 25.5 L34.5 27.5Z" fill="#fff" />
        <path d="M18.6 30.8 L22 26 L25.5 30.2 L22.5 31.5Z" fill="#fff" />
        <path d="M5 57 Q20 50 36 55 T67 53 L67 57Z" fill="var(--sea-shadow)" />
      </g>
      {/* on-air lamp: "V ŽIVO" (live) on a red box when the show is running */}
      <g transform="translate(145 12)">
        <rect x="38" y="-12" width="9" height="14" rx="3" fill="var(--slate-light)" />
        <rect x="0" y="4" width="85" height="30" rx="11" fill={onAir ? 'var(--poppy-shadow)' : '#9aa6a9'} />
        <rect x="0" y="0" width="85" height="30" rx="11" fill={onAir ? 'var(--poppy)' : 'var(--line-strong)'} />
        <rect x="9" y="5" width="22" height="4" rx="2" fill={onAir ? '#ff9a9a' : '#e3e7e8'} />
        <text x="42.5" y="21" textAnchor="middle" className={s.lampText} fill={onAir ? '#fff' : '#f4f6f6'}>
          V ŽIVO
        </text>
      </g>
    </svg>
  );
}

function Desk({ onAir }: { onAir: boolean }) {
  const meter = (x: number, delay: number) => (
    <g key={x} className={onAir ? s.meterOn : s.meter} style={{ animationDelay: `${delay}ms` }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={x} y={186 - i * 5} width="7" height="3.4" rx="1.7" fill={i >= 4 ? 'var(--poppy)' : i >= 3 ? 'var(--gold)' : 'var(--alpine)'} className={s[`led${i}`]} />
      ))}
    </g>
  );
  return (
    <svg className={s.layer} viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} aria-hidden>
      {/* desk: top surface with a front lip, then the front panel with the show's name */}
      <rect x="-10" y="182" width="395" height="30" rx="10" fill="var(--wood-light)" />
      <rect x="-10" y="204" width="395" height="12" fill="var(--wood)" />
      <rect x="-10" y="212" width="395" height="60" fill="var(--wood)" />
      <rect x="-10" y="212" width="395" height="6" fill="var(--wood-shadow)" />
      <rect x="112" y="228" width="151" height="30" rx="15" fill="var(--soca-shadow)" />
      <rect x="112" y="226" width="151" height="30" rx="15" fill="var(--soca)" />
      <text x="187.5" y="246.5" textAnchor="middle" className={s.deskName}>
        RADIO ZLATKO
      </text>

      {/* mixer, left: slanted slate box, four faders, two level meters */}
      <path d="M18 200 L28 160 L118 160 L126 200Z" fill="var(--slate-shadow)" />
      <path d="M20 196 L29 158 L117 158 L124 196Z" fill="var(--slate)" />
      <path d="M31 162 L115 162 L114 166 L32 166Z" fill="var(--slate-light)" />
      {[46, 62, 78, 94].map((x, i) => (
        <g key={x}>
          <rect x={x - 2} y="170" width="4" height="22" rx="2" fill="var(--slate-shadow)" />
          <rect x={x - 6} y={[176, 182, 172, 180][i]} width="12" height="7" rx="3" fill={['var(--soca)', 'var(--gold)', 'var(--poppy)', '#fff'][i]} />
        </g>
      ))}
      {meter(104, 0)}
      {meter(113, 180)}

      {/* script: two sheets lying on the desk, the top one with typed lines and a clip */}
      <path d="M206 186 L274 182 L282 204 L210 208Z" fill="var(--line-strong)" />
      <path d="M212 184 L280 186 L284 206 L210 206Z" fill="#fff" />
      {[190, 195, 200].map((y, i) => (
        <rect key={y} x={220} y={y} width={i === 2 ? 34 : 52} height="2.6" rx="1.3" fill="#c9d2d4" />
      ))}
      <rect x="240" y="181" width="12" height="7" rx="2.5" fill="var(--slate-light)" />

      {/* mug: Soča blue with a white band */}
      <g transform="translate(300 160)">
        <path d="M24 10 h4 a7 7 0 0 1 0 14 h-4" fill="none" stroke="var(--soca-shadow)" strokeWidth="5" />
        <rect x="0" y="4" width="26" height="30" rx="7" fill="var(--soca-shadow)" />
        <rect x="0" y="2" width="23" height="30" rx="7" fill="var(--soca)" />
        <rect x="0" y="14" width="23" height="6" fill="#fff" />
        <ellipse cx="13" cy="4" rx="12" ry="3.5" fill="var(--soca-deep)" />
      </g>

      {/* boom mic: arm from the top right corner, a joint, the mic pointing at Zlatko */}
      <path d="M390 30 L328 86 L300 128" fill="none" stroke="var(--slate-shadow)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M390 27 L328 83 L300 125" fill="none" stroke="var(--slate-light)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="328" cy="84" r="8" fill="var(--slate)" />
      <circle cx="326" cy="82" r="3" fill="var(--slate-light)" />
      <g transform="rotate(-24 284 136)">
        <rect x="290" y="129" width="22" height="14" rx="4" fill="var(--slate)" />
        <rect x="250" y="124" width="46" height="25" rx="12.5" fill={onAir ? 'var(--gold-shadow)' : '#9aa6a9'} />
        <rect x="250" y="124" width="42" height="22" rx="11" fill={onAir ? 'var(--gold)' : 'var(--line-strong)'} />
        {[260, 268, 276].map((x) => (
          <rect key={x} x={x} y="129" width="3" height="13" rx="1.5" fill={onAir ? 'var(--gold-shadow)' : '#9aa6a9'} />
        ))}
        <rect x="256" y="126.5" width="14" height="3" rx="1.5" fill={onAir ? '#ffe08a' : '#eef1f2'} />
      </g>
    </svg>
  );
}
