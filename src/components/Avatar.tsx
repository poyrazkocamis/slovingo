import type { Competitor } from '../lib/league';

// Solid, saturated circles with the first letter: how a profile without a photo looks.
const COLORS = ['#1fb0e8', '#ff9600', '#ce82ff', '#58c25a', '#ff5c7a', '#2fc2b2', '#ffc53d', '#7b8cff'];

/** Initial avatar for a league rival (or you). */
export function Avatar({ name, size = 44 }: { a?: Competitor['avatar']; name: string; size?: number }) {
  const code = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const bg = COLORS[code % COLORS.length];
  return (
    <span
      aria-hidden
      style={{
        width: size,
        height: size,
        flex: 'none',
        borderRadius: '50%',
        background: bg,
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        font: `900 ${Math.round(size * 0.46)}px var(--font)`,
        boxShadow: 'inset 0 -3px 0 rgba(0,0,0,0.12)',
      }}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
