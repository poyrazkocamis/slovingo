/**
 * League art: rank medals (flat SVG, 3 tones, no outlines), zone dividers and the illustrated tier badges.
 */
import type { CSSProperties } from 'react';
import { TIERS } from '../lib/league';

const BADGES = import.meta.glob('../assets/icons/league-*.webp', { eager: true, import: 'default' }) as Record<string, string>;
export const badgeSrc = (tier: number) => BADGES[`../assets/icons/league-${TIERS[Math.max(0, Math.min(TIERS.length - 1, tier))].id}.webp`];

export function LeagueBadge({ tier, size = 64, muted, style, className }: { tier: number; size?: number; muted?: boolean; style?: CSSProperties; className?: string }) {
  return (
    <img
      src={badgeSrc(tier)}
      alt=""
      aria-hidden
      draggable={false}
      className={className}
      style={{ display: 'block', width: size, height: size * 1.13, objectFit: 'contain', flex: 'none', ...(muted ? { filter: 'grayscale(1) brightness(1.15)', opacity: 0.55 } : null), ...style }}
    />
  );
}

// base, shadow (rim + lower half), highlight
const METALS = [
  { base: '#ffbd2e', shade: '#e0930a', hi: '#ffe08a', ink: '#8a5200' }, // gold
  { base: '#c9d3d6', shade: '#9fadb1', hi: '#eef2f3', ink: '#4f5d61' }, // silver
  { base: '#e9a868', shade: '#c7834a', hi: '#f7cf9c', ink: '#7a4a22' }, // bronze
];
const RIBBONS = [
  ['#12b3ae', '#0a8783'],
  ['#3a8ef0', '#2568c4'],
  ['#ff5c5c', '#d93b3f'],
];

/** Ribbon medal for ranks 1–3: two ribbon tails behind a round medal with the rank on it. */
export function RankMedal({ rank, size = 34 }: { rank: 1 | 2 | 3; size?: number }) {
  const m = METALS[rank - 1];
  const [rb, rs] = RIBBONS[rank - 1];
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 40 46" aria-label={`Rank ${rank}`} role="img" style={{ display: 'block', flex: 'none' }}>
      {/* ribbon tails with notched ends */}
      <path d="M9 22 L4 42 L9.5 39 L13 44 L18 24 Z" fill={rs} />
      <path d="M31 22 L36 42 L30.5 39 L27 44 L22 24 Z" fill={rb} />
      {/* medal: rim, face, lower shade, highlight */}
      <circle cx="20" cy="18" r="16" fill={m.shade} />
      <circle cx="20" cy="17" r="15" fill={m.base} />
      <circle cx="20" cy="17" r="11.2" fill={m.shade} />
      <circle cx="20" cy="16.4" r="10" fill={m.base} />
      <path d="M11.5 12 A10 10 0 0 1 22 6.6 A9 9 0 0 0 13.4 13.8 Z" fill={m.hi} />
      <text x="20" y="21.6" textAnchor="middle" fontFamily="Fredoka, Nunito, sans-serif" fontWeight="700" fontSize="14" fill={m.ink}>
        {rank}
      </text>
    </svg>
  );
}

/** Chunky chevron for the zone dividers (up = promotion, down = demotion). */
function Chevron({ dir, color }: { dir: 'up' | 'down'; color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden style={{ flex: 'none', transform: dir === 'down' ? 'rotate(180deg)' : undefined }}>
      <path d="M3 11.5 L9 5.5 L15 11.5" fill="none" stroke={color} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Divider row inside the league list: "Promotion zone" (green) under the top 3, "Demotion zone" (red) above the bottom 2. */
export function ZoneDivider({ kind }: { kind: 'up' | 'down' }) {
  const up = kind === 'up';
  const color = up ? 'var(--alpine-shadow)' : 'var(--poppy-shadow)';
  const tint = up ? 'var(--alpine-light)' : 'var(--poppy-light)';
  return (
    <li
      aria-label={up ? 'Promotion zone' : 'Demotion zone'}
      data-zone={kind}
      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 14px', background: tint, color, font: '800 12px var(--font-display)', letterSpacing: '0.08em', textTransform: 'uppercase' }}
    >
      <Chevron dir={kind} color={color} />
      <span style={{ flex: 'none' }}>{up ? 'Promotion zone' : 'Demotion zone'}</span>
      <span style={{ flex: 1, height: 3, borderRadius: 2, background: color, opacity: 0.35 }} />
      <Chevron dir={kind} color={color} />
    </li>
  );
}
