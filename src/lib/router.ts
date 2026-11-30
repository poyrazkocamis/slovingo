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
    const onChange = () => setRoute(parse(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(to: string) {
  const target = to.startsWith('#') ? to : `#${to}`;
  if (window.location.hash === target) return;
  window.location.hash = target;
}
