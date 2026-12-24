// Checks that screens fit a short iPhone Safari viewport (375 × 630 by default): the page never scrolls and nothing
// visible is cut off outside a scrolling area. Screenshots go to screenshots/short/<name>.png.
// Usage (dev server running): node scripts/fit-audit.mjs [--engine=webkit] [--only=name,name]
import { chromium, webkit } from '@playwright/test';
import fs from 'node:fs';

const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const H = Number(process.env.SHOT_H ?? 630);
const seedFile = (f) => fs.readFileSync(`scripts/seeds/${f}.json`, 'utf8');
const fresh = JSON.stringify({ state: { onboarded: false }, version: 0 });

// name, hash, seed, optional steps (clicks by role name / text)
const SCREENS = [
  ['onboarding-1', '/welcome', fresh],
  ['onboarding-2', '/welcome', fresh, [/Nice to meet you/]],
  ['onboarding-3', '/welcome', fresh, [/Nice to meet you/, 'fill:Alex', /^Continue$/]],
  ['onboarding-4', '/welcome', fresh, [/Nice to meet you/, 'fill:Alex', /^Continue$/, /Regular/, /^Continue$/]],
  ['onboarding-5', '/welcome', fresh, [/Nice to meet you/, 'fill:Alex', /^Continue$/, /Regular/, /^Continue$/, /^Continue$/]],
  ['map', '/', seedFile('progress')],
  ['map-a1', '/', seedFile('a1')],
  ['practice', '/practice', seedFile('progress')],
  ['phrases', '/phrases', seedFile('progress')],
  ['phrases-cafe', '/phrases/cafe', seedFile('progress')],
  ['phrases-show', '/phrases/bus', seedFile('progress'), [/Show large: Eno/]],
  ['quests', '/quests', seedFile('quests-tab')],
  ['league', '/league', seedFile('progress')],
  ['profile', '/profile', seedFile('progress')],
  ['sections', '/sections', seedFile('sections')],
  ['guidebook', '/guide/u1', seedFile('progress')],
  ['story', '/story/story-nika', seedFile('progress')],
  ['call', '/call/' + (flags.call ?? 'call-nika'), seedFile('calls')],
  ['podcast', '/podcast/pod-ti-vi', seedFile('progress')],
  ['adventure', '/adventure/' + (flags.adv ?? 'adv-pekarna'), seedFile('adventure')],
  ['rush', '/rush', seedFile('rush')],
  ['legendary-intro', '/legendary/u1l1', seedFile('legendary')],
  ['skip-intro', '/skip/u2', seedFile('skip')],
  ['chest-gold', '/dev', seedFile('progress'), [/Gold chest/]],
  ['chest-gold-open', '/dev', seedFile('progress'), [/Gold chest/, /^Open$/]],
];

const only = flags.only?.split(',');
const engine = flags.engine === 'webkit' ? webkit : chromium;
const browser = await engine.launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' }));
fs.mkdirSync('screenshots/short', { recursive: true });
let bad = 0;
for (const [name, hash, seed, steps = []] of SCREENS) {
  if (only && !only.includes(name)) continue;
  const ctx = await browser.newContext({ viewport: { width: 375, height: H }, deviceScaleFactor: 2, hasTouch: true, ...(flags.engine === 'webkit' ? {} : { isMobile: true }) });
  const page = await ctx.newPage();
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('slovingo-save-v1', s);
      sessionStorage.setItem('seeded', '1');
    }
  }, seed);
  await page.goto(base + '#' + hash);
  await page.waitForTimeout(1500);
  for (const st of steps) {
    if (typeof st === 'string' && st.startsWith('fill:')) {
      await page.locator('input, textarea').first().fill(st.slice(5));
      await page.waitForTimeout(300);
      continue;
    }
    const b = page.getByRole('button', { name: st }).first();
    if (await b.isVisible().catch(() => false)) {
      await b.scrollIntoViewIfNeeded();
      await b.click({ timeout: 5000 }).catch(() => console.log('  step failed:', st));
      await page.waitForTimeout(2600);
    }
  }
  const r = await page.evaluate(() => {
    const vh = innerHeight;
    const scrolls = (el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const o = getComputedStyle(p).overflowY;
        if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return true;
      }
      return false;
    };
    const cut = [];
    for (const el of document.querySelectorAll('button, h1, h2, h3, p, input, textarea, [role=button]')) {
      const rc = el.getBoundingClientRect();
      if (!rc.width || !rc.height || getComputedStyle(el).visibility === 'hidden') continue;
      if ((rc.bottom > vh + 1 || rc.top < -1) && !scrolls(el)) cut.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(rc.top)}–${Math.round(rc.bottom)}`);
    }
    const inner = [...document.querySelectorAll('*')].filter((el) => {
      const o = getComputedStyle(el).overflowY;
      return (o === 'auto' || o === 'scroll') && el.scrollHeight - el.clientHeight > 1;
    }).map((el) => `${(el.className || el.tagName).toString().slice(0, 30)} +${el.scrollHeight - el.clientHeight}`);
    return { page: document.scrollingElement.scrollHeight - vh, cut, inner, hash: location.hash };
  });
  await page.screenshot({ path: `screenshots/short/${name}.png` });
  const ok = r.page <= 0 && !r.cut.length;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'BAD '} ${name} (${r.hash}) page:${r.page} inner:[${r.inner.join('; ')}]${r.cut.length ? '\n     cut: ' + r.cut.join('\n          ') : ''}`);
  await ctx.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
