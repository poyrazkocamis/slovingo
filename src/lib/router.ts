import { useEffect, useState } from 'react';

/** Tiny hash router: '#/lesson/u1l1' -> { path: 'lesson', params: ['u1l1'] } */
export interface Route {
  path: string;
  params: string[];
}

function parse(hash: string): Route {
  // a magic-link landing (#access_token=…) or an auth error (#error=…) is not a route: Supabase reads it, we show home
  if (/^#\/?[a-z_]+=/.test(hash)) return { path: '', params: [] };
  const clean = hash.replace(/^#\/?/, '');
  const [path = '', ...params] = clean.split('/').filter(Boolean);
  return { path, params };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(window.location.hash));
  useEffect(() => {
    let here = window.location.hash;
    const onChange = () => {
      const byApp = internal;
      internal = false;
      if (!byApp && backGuard?.()) return window.history.pushState(null, '', here || '#/');
      here = window.location.hash;
      setRoute(parse(here));
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/** Full-screen sessions: leaving one replaces it in the history, so Back never drops you into it again. */
const SESSIONS = new Set(['lesson', 'legendary', 'skip', 'review', 'rush', 'cards', 'refresh', 'weak', 'build', 'story', 'podcast', 'call', 'adventure', 'welcome', 'signin']);
export const inSession = () => SESSIONS.has(parse(window.location.hash).path);

let backGuard: (() => boolean) | null = null;
let internal = false;
/**
 * While set, the browser's Back (or the iPhone edge swipe) asks this first: return true to stay on the screen
 * (a lesson opens its "Wait, don't go!" sheet instead of throwing the round away). Returns the clean-up.
 */
export function guardBack(fn: () => boolean) {
  backGuard = fn;
  return () => {
    if (backGuard === fn) backGuard = null;
  };
}

export function navigate(to: string) {
  const target = to.startsWith('#') ? to : `#${to}`;
  if (window.location.hash === target) return;
  internal = true;
  if (inSession()) window.location.replace(target);
  else window.location.hash = target;
}
