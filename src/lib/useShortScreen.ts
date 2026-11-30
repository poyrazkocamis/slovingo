import { useSyncExternalStore } from 'react';

/**
 * True on short viewports (max-height 700px): iPhone Safari with its address bar and toolbar leaves
 * about 375 × 630 on an iPhone 12 mini. Same breakpoint as the CSS `@media (max-height: 700px)` rules,
 * for sizes set in props (mascots, picture art) rather than CSS.
 */
const QUERY = '(max-height: 700px)';

function subscribe(cb: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia(QUERY);
  mq.addEventListener?.('change', cb);
  return () => mq.removeEventListener?.('change', cb);
}
const snapshot = () => (typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(QUERY).matches);

export function useShortScreen(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}

/** Picks the short-screen size when the viewport is short. */
export function useFit<T>(tall: T, short: T): T {
  return useShortScreen() ? short : tall;
}
