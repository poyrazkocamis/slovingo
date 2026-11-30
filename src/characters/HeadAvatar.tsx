/**
 * A small head avatar for story lines: the face of a cast sprite, cropped into a rounded tile.
 * The expression follows the line's mood (content/stories.ts `Mood`); while the character's own voice
 * plays, the mouth lip-syncs with the talk0–2 frames.
 *
 * Moods map to sprite files (src/assets/characters/<who>/<sprite>.webp). A mood without its own art
 * falls back through MOOD_FALLBACK, so new expressions (shocked, smug, cross…) only need a new entry in
 * MOODS plus a fallback here; drawing `<who>/<mood>.webp` later makes it appear with no code change.
 */
import { motion, type TargetAndTransition } from 'motion/react';
import type { Mood } from '../content/stories';
import type { CastId } from './names';
import { useMouth } from './useMouth';

const FILES = import.meta.glob('../assets/characters/*/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const sprite = (who: CastId, name: string): string | undefined => FILES[`../assets/characters/${who}/${name}.webp`];

/** Which sprite a mood is drawn with (neutral is the idle pose). */
const MOOD_SPRITE: Record<string, string> = { neutral: 'idle', talking: 'talking', happy: 'happy', sad: 'sad' };
/**
 * Stand-in art for moods that have no sprite of their own yet. Ready for the next cast redraw:
 * add the mood to MOODS (content/stories.ts) and it shows this face until `<who>/<mood>.webp` exists.
 */
const MOOD_FALLBACK: Record<string, string> = { shocked: 'talking', smug: 'happy', cross: 'sad' };

/** The sprite file for a mood: its own art, else its stand-in, else the idle pose. */
export function moodSprite(who: CastId, mood: string): string | undefined {
  for (const name of [MOOD_SPRITE[mood] ?? mood, MOOD_FALLBACK[mood], 'idle']) {
    const file = name ? sprite(who, name) : undefined;
    if (file) return file;
  }
  return undefined;
}

/**
 * Where each face sits in its 568 px tall sprite: centre (x as a fraction of the width, y in px)
 * and the window height shown in the tile (a bit more than the head, hats and buns included).
 */
const FACE: Record<CastId, { x: number; y: number; h: number }> = {
  nika: { x: 0.555, y: 150, h: 250 },
  gregor: { x: 0.5, y: 150, h: 265 },
  marta: { x: 0.5, y: 138, h: 255 },
  luka: { x: 0.5, y: 140, h: 250 },
};
/** Flat tile colours per character, picked from their outfits (base + a darker shoulder band). */
const TILE: Record<CastId, [string, string]> = {
  nika: ['#c6f1ee', '#9fe3dd'],
  gregor: ['#ffe2e0', '#ffc7c2'],
  marta: ['#fff0c4', '#ffe08a'],
  luka: ['#dbeafe', '#bcd6fb'],
};

function motionFor(mood: Mood, speaking: boolean): TargetAndTransition {
  if (mood === 'happy') return { y: [0, -3, 0, -1, 0], rotate: 0, transition: { duration: 0.6 } };
  if (mood === 'sad') return { y: 2, rotate: -3, transition: { type: 'spring', stiffness: 200, damping: 18 } };
  if (speaking) return { y: [0, -1, 0], rotate: [0, -2, 0, 2, 0], transition: { duration: 0.9, repeat: Infinity, ease: 'easeInOut' } };
  return { y: 0, rotate: 0, transition: { duration: 0.3 } };
}

interface Props {
  who: CastId;
  mood?: Mood;
  /** The character's voice is playing this line: lip-sync instead of the still mood face. */
  speaking?: boolean;
  size?: number;
}

export function HeadAvatar({ who, mood = 'neutral', speaking = false, size = 52 }: Props) {
  // Lip-sync only on calm faces: a happy or sad line keeps its expression and bobs instead.
  const lipsync = speaking && (mood === 'neutral' || mood === 'talking') && !!sprite(who, 'talk0');
  const mouth = useMouth(who, lipsync);
  const src = lipsync ? sprite(who, `talk${mouth ?? 0}`) ?? moodSprite(who, mood) : moodSprite(who, mood);
  const face = FACE[who];
  const scale = size / face.h; // px per sprite px
  const imgH = 568 * scale;
  const [base, band] = TILE[who];
  return (
    <div
      role="img"
      aria-label={`${who} (${mood})`}
      data-mood={mood}
      style={{ position: 'relative', width: size, height: size, flex: 'none', borderRadius: size * 0.32, overflow: 'hidden', background: base }}
    >
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '26%', background: band }} />
      <motion.div key={mood} style={{ position: 'absolute', inset: 0, originY: 1 }} initial={{ scale: 0.94 }} animate={{ scale: 1, ...motionFor(mood, speaking) }}>
        <img
          src={src}
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            height: imgH,
            width: 'auto',
            maxWidth: 'none',
            left: '50%',
            top: size / 2 - face.y * scale,
            transform: `translateX(-${face.x * 100}%)`,
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        />
      </motion.div>
    </div>
  );
}
