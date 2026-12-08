/**
 * "Report a bug / Suggest something / Fix my Slovenian": opens a pre-filled GitHub issue form
 * (.github/ISSUE_TEMPLATE/*.yml). Field ids in the query string fill the form's fields.
 * Only app context goes in: screen, exercise and answers. Never the nickname, email or progress.
 */
export const REPO_URL = 'https://github.com/poyrazkocamis/slovingo';
export const CONTRIBUTING_URL = `${REPO_URL}/blob/master/CONTRIBUTING.md`;

export type FeedbackKind = 'bug' | 'idea' | 'slovenian';

const TEMPLATE: Record<FeedbackKind, string> = { bug: 'bug.yml', idea: 'idea.yml', slovenian: 'slovenian.yml' };
const MAX_URL = 7000; // GitHub refuses very long URLs

/** Browser + OS only, from the user agent (no full UA string). */
export function deviceLabel(ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''): string {
  const os = /iPhone|iPad/.test(ua) ? `iOS ${ua.match(/OS (\d+[_\d]*)/)?.[1]?.replace(/_/g, '.') ?? ''}`.trim()
    : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X/.test(ua) ? 'macOS'
    : /Linux/.test(ua) ? 'Linux' : 'unknown OS';
  const browser = /CriOS|Chrome\//.test(ua) && !/Edg\//.test(ua) ? 'Chrome' : /Edg\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'browser';
  const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone);
  const size = typeof window !== 'undefined' ? ` · ${window.innerWidth}×${window.innerHeight}` : '';
  const build = import.meta.env.VITE_BUILD ? ` · build ${import.meta.env.VITE_BUILD}` : '';
  return `${browser} on ${os}${standalone ? ' (home-screen app)' : ''}${size}${build}`;
}

export interface FeedbackContext {
  title?: string;
  /** Pre-filled fields, by the issue form's field id. */
  fields?: Record<string, string>;
}

export function feedbackUrl(kind: FeedbackKind, ctx: FeedbackContext = {}): string {
  const where = typeof location !== 'undefined' ? location.hash.replace(/^#/, '') || '/' : '';
  const fields: Record<string, string> = { device: deviceLabel(), ...(kind !== 'idea' && where ? { where } : {}), ...ctx.fields };
  const q = new URLSearchParams({ template: TEMPLATE[kind] });
  if (ctx.title) q.set('title', ctx.title);
  for (const [k, v] of Object.entries(fields)) if (v) q.set(k, v);
  let url = `${REPO_URL}/issues/new?${q}`;
  // too long: drop the longest field's tail until it fits
  while (url.length > MAX_URL) {
    const [k, v] = [...q.entries()].sort((a, b) => b[1].length - a[1].length)[0];
    q.set(k, v.slice(0, Math.floor(v.length * 0.7)) + '…');
    url = `${REPO_URL}/issues/new?${q}`;
  }
  return url;
}

export function openFeedback(kind: FeedbackKind, ctx?: FeedbackContext) {
  window.open(feedbackUrl(kind, ctx), '_blank', 'noopener');
}
