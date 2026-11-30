// Frames of the "Let's go!" transition from a map node into a lesson (dev server running).
// Usage: node scripts/launch-shots.mjs [--engine=webkit] [--reduced]   → screenshots/short/launch-<ms>.png
import { chromium, webkit, devices } from '@playwright/test';
import fs from 'node:fs';
const flags = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const H = Number(process.env.SHOT_H ?? 630);
const wk = flags.engine === 'webkit';
const browser = await (wk ? webkit : chromium).launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' }));
const ctx = await browser.newContext({ ...(wk ? devices['iPhone 12 Mini'] : { deviceScaleFactor: 2, hasTouch: true }), viewport: { width: 375, height: H }, reducedMotion: flags.reduced ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));
const seed = fs.readFileSync('scripts/seeds/progress.json', 'utf8');
await page.addInitScript((s) => {
  if (!sessionStorage.getItem('seeded')) {
    localStorage.setItem('slovingo-save-v1', s);
    sessionStorage.setItem('seeded', '1');
  }
}, seed);
await page.goto(base + '#/');
await page.waitForTimeout(1800);
await page.locator('[data-node] [data-face]').first(); // nodes rendered
// the reminders primer can sit over the map (Chromium can still ask for notifications)
const later = page.locator('[class*=_later_]');
if (await later.isVisible().catch(() => false)) { await later.click(); await page.waitForTimeout(500); }
const cur = page.locator('svg[class*=ring]').first().locator('..');
await cur.click();
await page.waitForTimeout(600);
fs.mkdirSync('screenshots/short', { recursive: true });
const tag = (wk ? 'wk-' : '') + (flags.reduced ? 'reduced-' : '');
await page.screenshot({ path: `screenshots/short/launch-${tag}0-popover.png` });
await page.getByRole('button', { name: /^Start/ }).click();
const t0 = Date.now();
for (const ms of [120, 260, 400, 560, 800]) {
  await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
  await page.screenshot({ path: `screenshots/short/launch-${tag}${ms}.png` });
}
console.log('hash', await page.evaluate(() => location.hash), 'overlay gone', !(await page.getByTestId('lesson-launch').count()));
await browser.close();
