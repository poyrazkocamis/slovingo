/**
 * Achievement tiles: a chunky rounded tile in the achievement's colour with a flat SVG glyph (2–3 tones, no
 * outlines) and a "LEVEL n" ribbon; the row adds the Slovenian name, its English meaning, the bar to the next
 * level and what that level asks for.
 */
import { motion } from 'motion/react';
import { ACHIEVEMENT_BY_ID, achievementLevel, type AchievementId, type AchievementSource } from '../lib/achievements';
import { ProgressBar } from './ui/ProgressBar';
import s from './Achievements.module.css';

const TONES: Record<AchievementId, { base: string; shade: string; light: string }> = {
  ogenj: { base: '#ff8a1f', shade: '#d9650a', light: '#ffe6cc' },
  modrec: { base: '#ffbd2e', shade: '#e0930a', light: '#fff0c4' },
  besednjak: { base: '#12b3ae', shade: '#0a8783', light: '#c6f1ee' },
  legenda: { base: '#3b4649', shade: '#262f31', light: '#5b6a6e' },
  prvak: { base: '#3cc062', shade: '#24934a', light: '#d4f5dc' },
};

function Glyph({ id }: { id: AchievementId }) {
  switch (id) {
    case 'ogenj': // a flame
      return (
        <>
          <path d="M32 8 C36 18 48 22 48 38 A16 16 0 0 1 16 38 C16 30 20 25 24 21 C25 27 27 30 30 31 C29 22 29 15 32 8Z" fill="#fff3d1" />
          <path d="M32 8 C36 18 48 22 48 38 A16 16 0 0 1 32 54Z" fill="#ffe08a" />
          <path d="M32 32 C34 37 40 39 40 45 A8 8 0 0 1 24 45 C24 41 27 38 29 36 C30 38 31 39 32 39Z" fill="#ff5c5c" />
        </>
      );
    case 'modrec': // the sage: a lightning bolt (XP) over an open book
      return (
        <>
          <path d="M10 42 Q21 38 31 44 L31 56 Q21 50 10 54Z" fill="#fff3d1" />
          <path d="M54 42 Q43 38 33 44 L33 56 Q43 50 54 54Z" fill="#ffe08a" />
          <path d="M36 6 L20 30 L30 30 L26 46 L44 20 L34 20 L38 6Z" fill="#fff" />
          <path d="M36 6 L38 6 L34 20 L44 20 L26 46 L34 20Z" fill="#fff3d1" />
        </>
      );
    case 'besednjak': // a speech bubble with the letter Č
      return (
        <>
          <path d="M14 12 h36 a8 8 0 0 1 8 8 v18 a8 8 0 0 1 -8 8 h-20 l-10 9 v-9 h-6 a8 8 0 0 1 -8 -8 v-18 a8 8 0 0 1 8 -8Z" fill="#fff" />
          <path d="M50 12 a8 8 0 0 1 8 8 v18 a8 8 0 0 1 -8 8 h-12 Q52 30 50 12Z" fill="#e9f8f7" />
          <text x="32" y="38.5" textAnchor="middle" fontFamily="Fredoka, Nunito, sans-serif" fontWeight="700" fontSize="24" fill="#0a8783">
            Č
          </text>
        </>
      );
    case 'legenda': // Zlatorog's golden horns
      return (
        <>
          <path d="M26 50 Q12 40 14 22 Q16 10 26 8 Q20 18 22 28 Q24 38 30 44Z" fill="#ffbd2e" />
          <path d="M38 50 Q52 40 50 22 Q48 10 38 8 Q44 18 42 28 Q40 38 34 44Z" fill="#ffbd2e" />
          <path d="M26 50 Q16 42 16 30 Q20 40 30 44Z" fill="#e0930a" />
          <path d="M38 50 Q48 42 48 30 Q44 40 34 44Z" fill="#e0930a" />
          <path d="M17 18 L22 17 M18 26 L23 25 M47 18 L42 17 M46 26 L41 25" stroke="#ffe08a" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="52" r="5" fill="#ffe08a" />
        </>
      );
    case 'prvak': // a podium with a star over the top step
      return (
        <>
          <rect x="22" y="30" width="20" height="26" rx="2.5" fill="#fff" />
          <rect x="8" y="40" width="15" height="16" rx="2.5" fill="#e9f8f7" />
          <rect x="41" y="44" width="15" height="12" rx="2.5" fill="#e9f8f7" />
          <text x="32" y="48" textAnchor="middle" fontFamily="Fredoka, Nunito, sans-serif" fontWeight="700" fontSize="14" fill="#24934a">
            1
          </text>
          <path d="M32 6 L35.3 13.2 L43 14 L37.2 19.2 L38.9 26.8 L32 22.9 L25.1 26.8 L26.8 19.2 L21 14 L28.7 13.2Z" fill="#ffbd2e" />
          <path d="M32 6 L35.3 13.2 L43 14 L37.2 19.2 L38.9 26.8 L32 22.9Z" fill="#e0930a" />
        </>
      );
  }
}

/** The tile alone (glyph + LEVEL ribbon). Level 0 shows the glyph greyed. */
export function AchievementTile({ id, level, size = 76, pop }: { id: AchievementId; level: number; size?: number; pop?: boolean }) {
  const t = TONES[id];
  const locked = level === 0;
  return (
    <motion.div
      className={s.tile}
      style={{ width: size }}
      initial={pop ? { scale: 0.4, rotate: -12 } : false}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 11 }}
    >
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden style={{ display: 'block', ...(locked ? { filter: 'grayscale(1) brightness(1.15)', opacity: 0.55 } : null) }}>
        <rect x="2" y="5" width="60" height="57" rx="16" fill={t.shade} />
        <rect x="2" y="2" width="60" height="56" rx="16" fill={t.base} />
        <path d="M10 10 Q14 5 22 5 L18 9 Q13 10 10 14Z" fill={t.light} />
        <g transform="translate(6 4) scale(0.8125)">
          <Glyph id={id} />
        </g>
      </svg>
      <span className={s.ribbon} style={{ background: locked ? 'var(--ink-faint)' : t.shade }}>
        {locked ? 'Locked' : `Level ${level}`}
      </span>
    </motion.div>
  );
}

/** A Profile row: tile, name + meaning, bar to the next level with "value / next", and the next goal. */
export function AchievementRow({ id, source }: { id: AchievementId; source: AchievementSource }) {
  const a = ACHIEVEMENT_BY_ID[id];
  const lv = achievementLevel(id, source);
  return (
    <div className={s.row} data-testid={`ach-${id}`} data-level={lv.level}>
      <AchievementTile id={id} level={lv.level} size={64} />
      <div className={s.main}>
        <div className={s.top}>
          <b className={s.name}>{a.name}</b>
          <span className={s.meaning}>{a.meaning}</span>
        </div>
        <div className={s.bar}>
          <ProgressBar value={lv.progress} color={lv.max ? "gold" : "alpine"} height={16} glint={false} />
          <span className={s.count}>{lv.max ? `${lv.value} · max` : `${lv.value} / ${lv.next}`}</span>
        </div>
        <span className={s.goal}>{lv.max ? 'Top level reached. Legendary!' : a.goal(lv.next!)}</span>
      </div>
    </div>
  );
}
