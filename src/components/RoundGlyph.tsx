import type { RoundKind } from '../engine/rounds';

/** Icons of the four lesson rounds: flat, rounded, one colour with a lighter second tone. */
export function RoundGlyph({ kind, size = 24 }: { kind: RoundKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      {kind === 'learn' && (
        // a sprout
        <>
          <path d="M10.7 21.2V12.4h2.6v8.8a1.3 1.3 0 0 1-2.6 0Z" />
          <path d="M11.6 13.4C6 13.6 2.6 10.6 2.4 5.5c0-.6.4-1 1-1 5.2.1 8.2 3.3 8.2 8.900Z" />
          <path d="M12.8 11.200c0-4.8 2.9-7.7 7.8-7.9.6 0 1 .4 1 1-.2 4.5-3.4 7.1-8.8 6.900Z" opacity="0.6" />
        </>
      )}
      {kind === 'listen' && (
        // headphones
        <>
          <path d="M3.6 14v-2a8.4 8.4 0 0 1 16.8 0v2" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" opacity="0.6" />
          <rect x="2.4" y="12.4" width="6" height="8.6" rx="2.6" />
          <rect x="15.6" y="12.4" width="6" height="8.6" rx="2.6" />
        </>
      )}
      {kind === 'spot' && (
        // an open eye
        <>
          <path d="M1.8 12C4 7.4 7.6 5 12 5s8 2.4 10.2 7c-2.2 4.6-5.8 7-10.2 7s-8-2.4-10.2-7Z" opacity="0.5" />
          <circle cx="12" cy="12" r="4.6" />
        </>
      )}
      {kind === 'build' && (
        // stacked blocks
        <>
          <rect x="7" y="2.8" width="10" height="8.2" rx="2.2" opacity="0.6" />
          <rect x="1.8" y="12.6" width="9.6" height="8.6" rx="2.2" />
          <rect x="12.6" y="12.6" width="9.6" height="8.6" rx="2.2" />
        </>
      )}
      {kind === 'life' && (
        // two speech bubbles
        <>
          <path d="M9.5 8.500h10.300c1.2 0 2.2 1 2.2 2.200v5.600c0 1.2-1 2.2-2.2 2.200h-.5v2.200c0 .7-.8 1-1.3.6l-3.2-2.800H9.500c-1.2 0-2.2-1-2.2-2.200v-5.600c0-1.2 1-2.2 2.2-2.200Z" opacity="0.55" />
          <path d="M4.2 2.600h9.600c1.2 0 2.2 1 2.2 2.200v5c0 1.2-1 2.2-2.2 2.200H9l-3 2.700c-.5.4-1.2.1-1.2-.5V12h-.6C3 12 2 11 2 9.800v-5c0-1.2 1-2.2 2.2-2.200Z" />
        </>
      )}
    </svg>
  );
}
