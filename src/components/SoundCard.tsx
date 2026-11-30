/**
 * A sound card: a speaker badge and a little waveform, no text. Tapping it plays its Slovenian text through the
 * normal clip pipeline (say()) and the bars dance while it plays. Once `revealed`, the text replaces the waveform.
 * Used by the audio match exercise; built to be reused by the radio warm-up (feature 10).
 */
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { say, type VoiceId } from '../lib/speech';
import { SpeakerIcon } from './icons';
import s from './SoundCard.module.css';

export type SoundCardTone = 'idle' | 'sel' | 'bad' | 'right' | 'done';

interface Props {
  text: string; // Slovenian, what is played (and shown once revealed)
  voice?: VoiceId;
  revealed?: boolean;
  tone?: SoundCardTone;
  disabled?: boolean;
  /** Called on every tap, after playback has started. */
  onPress?: () => void;
  /** Accessible name; defaults to "Play sound" (the text itself would give the answer away). */
  label?: string;
  size?: 'md' | 'lg';
  className?: string;
}

const BARS = 7;

/** Bar heights (0.3–1) from the text, so every card has its own fixed shape and the shape says nothing about the word. */
export function waveShape(text: string, n = BARS): number[] {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const v = ((h >>> 0) % 1000) / 1000;
    // a soft hump in the middle so it reads as a waveform, never a bar chart
    const hump = Math.sin(((i + 0.5) / n) * Math.PI);
    out.push(Math.min(1, 0.22 + 0.18 * hump + 0.6 * v));
  }
  return out;
}

export function Waveform({ text, playing, className }: { text: string; playing?: boolean; className?: string }) {
  const shape = useMemo(() => waveShape(text), [text]);
  const W = 6;
  const GAP = 4.5;
  const H = 28;
  return (
    <svg className={`${s.wave} ${playing ? s.playing : ''} ${className ?? ''}`} viewBox={`0 0 ${BARS * W + (BARS - 1) * GAP} ${H}`} aria-hidden>
      {shape.map((v, i) => {
        const h = Math.max(W, v * H);
        return <rect key={i} className={s.bar} style={{ animationDelay: `${(i * 97) % 420}ms` }} x={i * (W + GAP)} y={(H - h) / 2} width={W} height={h} rx={W / 2} />;
      })}
    </svg>
  );
}

export function SoundCard({ text, voice, revealed, tone = 'idle', disabled, onPress, label, size = 'md', className }: Props) {
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const play = () => {
    setPlaying(true);
    // onEnd also fires when another card (or anything else) takes over the voice, so only one card dances at a time
    say(text, false, voice, () => alive.current && setPlaying(false));
  };

  return (
    <motion.button
      type="button"
      className={`${s.card} ${s[size]} ${s[tone]} ${className ?? ''}`}
      aria-label={revealed ? text : (label ?? 'Play sound')}
      data-sound={text}
      disabled={disabled}
      animate={tone === 'bad' ? { x: [0, -6, 6, -4, 4, 0] } : tone === 'right' ? { scale: [1, 1.08, 1] } : {}}
      transition={{ duration: 0.35 }}
      onClick={() => {
        play();
        onPress?.();
      }}
    >
      <span className={`${s.badge} ${playing ? s.badgeOn : ''}`}>
        <SpeakerIcon size={size === 'lg' ? 24 : 20} color="#fff" />
      </span>
      {revealed ? (
        <motion.span key="word" className={s.word} initial={{ opacity: 0, y: 6, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}>
          {text}
        </motion.span>
      ) : (
        <Waveform text={text} playing={playing} />
      )}
    </motion.button>
  );
}
