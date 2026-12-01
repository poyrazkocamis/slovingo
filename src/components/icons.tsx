/**
 * Slovingo icon set.
 * Illustrated icons (src/assets/icons/*.webp, generated in the same chunky style as the characters and cut out
 * with scripts/cutout.mjs) for everything colourful; simple line glyphs (check, close, speaker, turtle, arrow)
 * stay as SVG so they can take any colour.
 */
import type { CSSProperties } from 'react';

interface IconProps {
  size?: number;
  style?: CSSProperties;
  className?: string;
  muted?: boolean; // grey "inactive" version
}

const FILES = import.meta.glob(['../assets/icons/*.webp', '../assets/chests/wood-closed.webp'], { eager: true, import: 'default' }) as Record<string, string>;
const src = (name: string) => FILES[`../assets/icons/${name}.webp`] ?? FILES[`../assets/${name}.webp`];

const MUTED: CSSProperties = { filter: 'grayscale(1) brightness(1.18) contrast(0.85)', opacity: 0.75 };

function pic(name: string) {
  const Icon = ({ size = 24, style, className, muted }: IconProps) => (
    <img
      src={src(name)}
      alt=""
      aria-hidden
      draggable={false}
      width={size}
      height={size}
      className={className}
      style={{ display: 'block', width: size, height: size, objectFit: 'contain', flex: 'none', pointerEvents: 'none', userSelect: 'none', ...(muted ? MUTED : null), ...style }}
    />
  );
  Icon.displayName = `Icon(${name})`;
  return Icon;
}

export const FlameIcon = pic('flame');
export const HeartIcon = pic('heart');
export const XpIcon = pic('bolt');
export const GemIcon = pic('gem');
export const MapIcon = pic('path');
export const PracticeIcon = pic('dumbbell');
export const ShieldIcon = pic('shield');
export const ProfileIcon = pic('profile');
/** Same flat wooden chest as the chest screen and quest rows. */
export const ChestIcon = pic('chests/wood-closed');
/** Streak freeze item: an ice cube (illustrated, same set as the other icons). */
export const FreezeIcon = pic('freeze');
/** Streak freeze: the streak flame frozen in a block of ice (flat, two tones per colour). */
export function SnowflakeIcon({ size = 24, style, className, muted }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} style={{ flex: 'none', ...(muted ? MUTED : null), ...style }} aria-hidden>
      {/* ice block */}
      <path d="M10 14 L24 6 L38 14 L38 34 L24 42 L10 34 Z" fill="#a8e2f6" />
      <path d="M24 6 L38 14 L38 34 L24 42 Z" fill="#7fcfee" />
      {/* frozen flame inside */}
      <path d="M24 13c1.5 4 6.5 6.5 6.5 12.5A6.5 6.5 0 0 1 17.5 25.5c0-3 1.6-5 3.2-6.4.3 2 1.2 3.2 2.3 3.8.2-3.6.4-6.6 1-9.9Z" fill="#3fa9dc" />
      <path d="M24 24c1 1.6 3 2.6 3 5a3 3 0 0 1-6 0c0-1.6.9-2.6 1.8-3.3.2.8.6 1.3 1.2 1.5V24Z" fill="#e8f8fe" />
      {/* glints */}
      <rect x="13.5" y="16" width="3.2" height="3.2" rx="0.8" fill="#fff" transform="rotate(45 15.1 17.6)" />
      <rect x="31.5" y="30" width="2.4" height="2.4" rx="0.6" fill="#fff" transform="rotate(45 32.7 31.2)" />
    </svg>
  );
}
export const LockIcon = pic('lock');
export const StarIcon = pic('star');
export const BellIcon = pic('bell');
export const BookIcon = pic('book');
export const TargetIcon = pic('target');
export const TrophyIcon = pic('trophy');

function svgProps(size: number, p: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    style: p.style,
    className: p.className,
    'aria-hidden': true,
  } as const;
}

export function CheckIcon(p: IconProps & { color?: string }) {
  return (
    <svg {...svgProps(p.size ?? 24, p)}>
      <path d="m4.5 12.5 4.8 4.8L19.5 7" stroke={p.color ?? 'currentColor'} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
export function CloseIcon(p: IconProps & { color?: string }) {
  return (
    <svg {...svgProps(p.size ?? 24, p)}>
      <path d="M6 6l12 12M18 6 6 18" stroke={p.color ?? 'currentColor'} strokeWidth="3.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
export function SpeakerIcon(p: IconProps & { color?: string; off?: boolean }) {
  const col = p.color ?? 'currentColor';
  return (
    <svg {...svgProps(p.size ?? 24, p)}>
      <path d="M3.5 9.4c0-.8.6-1.4 1.4-1.4h2.6l4.3-3.7c.7-.6 1.7-.1 1.7.8v13.8c0 .9-1 1.4-1.7.8L7.5 16H4.9c-.8 0-1.4-.6-1.4-1.4Z" fill={col} />
      {p.off ? (
        <path d="m16.5 9.5 5 5m0-5-5 5" stroke={col} strokeWidth="2.4" strokeLinecap="round" />
      ) : (
        <>
          <path d="M16.2 9a4.4 4.4 0 0 1 0 6" stroke={col} strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M18.8 6.4a8 8 0 0 1 0 11.2" stroke={col} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </>
      )}
    </svg>
  );
}
export function TurtleIcon(p: IconProps & { color?: string }) {
  const col = p.color ?? 'currentColor';
  return (
    <svg {...svgProps(p.size ?? 24, p)}>
      <path d="M4 15.5c0-4 3.2-7 7.2-7s7.2 3 7.2 7Z" fill={col} />
      <circle cx="20" cy="13.6" r="2.4" fill={col} />
      <rect x="5.5" y="15" width="3" height="4" rx="1.5" fill={col} />
      <rect x="13.5" y="15" width="3" height="4" rx="1.5" fill={col} />
    </svg>
  );
}
export function ArrowLeftIcon(p: IconProps & { color?: string }) {
  return (
    <svg {...svgProps(p.size ?? 24, p)}>
      <path d="M15 5 8 12l7 7" stroke={p.color ?? 'currentColor'} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

/** Cloud save: a chunky white cloud (Soča-tinted belly) with a gold up-arrow badge. Flat, three tones. */
export function CloudIcon({ size = 24, style, className, muted }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className={className} style={{ display: 'block', flex: 'none', ...(muted ? MUTED : null), ...style }}>
      <path d="M12 38h24a9 9 0 0 0 1.6-17.85A12 12 0 0 0 14.3 17.2 10.5 10.5 0 0 0 12 38Z" fill="#fff" />
      <path d="M5.2 31A10.5 10.5 0 0 0 12 38h24a9 9 0 0 0 8.9-7.6C42 33 39 34 36 34H12c-2.6 0-5-1.1-6.8-3Z" fill="var(--soca-light)" />
      <path d="M12 38h24a9 9 0 0 0 1.6-17.85A12 12 0 0 0 14.3 17.2 10.5 10.5 0 0 0 12 38Z" fill="none" stroke="var(--soca-shadow)" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="35" cy="34" r="9" fill="var(--gold)" />
      <path d="M35 39.5v-10m-4 4 4-4 4 4" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
