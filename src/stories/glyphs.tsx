/**
 * Flat glyphs for stories and podcasts, drawn in the app's style:
 * rounded geometry, solid fills, base + one shadow tone, no outlines.
 */

export function PlayGlyph({ size = 34, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M8 4.8c0-1 1.1-1.6 2-1.1l10 6.2c.8.5.8 1.7 0 2.2l-10 6.2c-.9.5-2-.1-2-1.1V4.8Z" fill={color} />
    </svg>
  );
}

export function PauseGlyph({ size = 34, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="5.5" y="4" width="4.6" height="16" rx="1.8" fill={color} />
      <rect x="13.9" y="4" width="4.6" height="16" rx="1.8" fill={color} />
    </svg>
  );
}

export function SkipGlyph({ size = 26, color = 'var(--ink-soft)', back }: { size?: number; color?: string; back?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={back ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M4 6.2c0-.9 1-1.4 1.7-.9l7.3 5.5c.6.5.6 1.4 0 1.9l-7.3 5.5c-.7.5-1.7 0-1.7-.9V6.2Z" fill={color} />
      <rect x="15.5" y="5" width="4" height="14" rx="1.6" fill={color} />
    </svg>
  );
}

/** Open book: the story node on the map. */
export function BookGlyph({ size = 36, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M2.5 5.6c0-.7.5-1.2 1.2-1.2 3 0 5.6.7 7.3 2.1v13.2c-1.8-1.3-4.3-2-7.3-2-.7 0-1.2-.5-1.2-1.2V5.6Z" fill={color} />
      <path d="M21.5 5.6c0-.7-.5-1.2-1.2-1.2-3 0-5.6.7-7.3 2.1v13.2c1.8-1.3 4.3-2 7.3-2 .7 0 1.2-.5 1.2-1.2V5.6Z" fill={color} opacity="0.82" />
    </svg>
  );
}

/** Headphones: the podcast node on the map. */
export function HeadphonesGlyph({ size = 36, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M3.5 14v-2a8.5 8.5 0 0 1 17 0v2" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
      <rect x="2.6" y="12.6" width="5.6" height="8" rx="2.4" fill={color} />
      <rect x="15.8" y="12.6" width="5.6" height="8" rx="2.4" fill={color} />
    </svg>
  );
}

/** Studio microphone for the podcast cover. Glows gold while the episode plays. */
export function MicArt({ size = 64, on }: { size?: number; on?: boolean }) {
  const head = on ? 'var(--gold)' : 'var(--line-strong)';
  const headShadow = on ? 'var(--gold-shadow)' : '#b4bec1';
  return (
    <svg width={size} height={size * 1.4} viewBox="0 0 40 56" aria-hidden>
      {/* stand */}
      <rect x="18" y="30" width="4" height="18" rx="2" fill="#8c9a9e" />
      <rect x="9" y="46" width="22" height="6" rx="3" fill="#6f7d81" />
      <path d="M8 22a12 12 0 0 0 24 0" fill="none" stroke="#8c9a9e" strokeWidth="3.4" strokeLinecap="round" />
      {/* head */}
      <rect x="11" y="2" width="18" height="28" rx="9" fill={headShadow} />
      <rect x="11" y="2" width="15.5" height="25.5" rx="8" fill={head} />
      {[9, 14, 19].map((y) => (
        <rect key={y} x="14" y={y} width="10" height="2.4" rx="1.2" fill={headShadow} />
      ))}
    </svg>
  );
}

/** True: an alpine-green disc with a chunky white tick (base + shadow tone, no outline). */
export function TrueMark({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <circle cx="24" cy="26" r="20" fill="var(--alpine-shadow)" />
      <circle cx="24" cy="23" r="20" fill="var(--alpine)" />
      <path d="M14.5 23.5l6.5 6.5 12.5-13" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** False: a poppy-red disc with a chunky white cross. */
export function FalseMark({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <circle cx="24" cy="26" r="20" fill="var(--poppy-shadow)" />
      <circle cx="24" cy="23" r="20" fill="var(--poppy)" />
      <path d="M16.5 15.5l15 15M31.5 15.5l-15 15" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

/** A chunky phone handset (calls): `down` turns it to the hang-up angle. */
export function PhoneGlyph({ size = 34, color = '#fff', down }: { size?: number; color?: string; down?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden style={down ? { transform: 'rotate(135deg)' } : undefined}>
      <path
        d="M9.2 3.6c1-.6 2.3-.3 3 .6l3 4.2c.7 1 .5 2.3-.4 3.1l-2 1.7c1.2 2.7 3.3 4.9 6 6.1l1.7-2c.8-.9 2.1-1.1 3.1-.4l4.2 3c.9.7 1.2 2 .6 3l-1.6 2.8c-.7 1.2-2.1 1.8-3.4 1.5C14.6 25.4 8.6 19.4 6.8 10.6c-.3-1.3.3-2.7 1.5-3.4Z"
        fill={color}
      />
    </svg>
  );
}

/** Game controller: the adventure node on the map. Our own shape: a rounded pad with a cross and two buttons. */
export function ControllerGlyph({ size = 36, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path
        d="M7.2 6.5h9.6c2.6 0 4.5 1.9 5 4.6l.9 5.2c.4 2.1-1.2 3.9-3.2 3.9-1.2 0-2.2-.6-2.8-1.6l-1-1.6H8.3l-1 1.6c-.6 1-1.6 1.6-2.8 1.6-2 0-3.6-1.8-3.2-3.9l.9-5.2c.5-2.7 2.4-4.6 5-4.6Z"
        fill={color}
      />
      <rect x="5.4" y="10.4" width="5.2" height="1.9" rx=".95" fill="var(--glyph-cut, rgba(0,0,0,.28))" />
      <rect x="7.05" y="8.75" width="1.9" height="5.2" rx=".95" fill="var(--glyph-cut, rgba(0,0,0,.28))" />
      <circle cx="16.2" cy="9.9" r="1.25" fill="var(--glyph-cut, rgba(0,0,0,.28))" />
      <circle cx="18.2" cy="12.4" r="1.25" fill="var(--glyph-cut, rgba(0,0,0,.28))" />
    </svg>
  );
}
