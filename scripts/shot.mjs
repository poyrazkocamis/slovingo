// Usage: node scripts/shot.mjs <outName> <hash> [--seed=file.json] [--wait=ms] [--full] [--click=selector]...
// Takes a 375x812 (iPhone 12 mini) screenshot of the running dev server (http://localhost:5173).
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const [name, hash = '/'] = process.argv.slice(2);
const flags = Object.fromEntries(
  process.argv
    .slice(4)
    .filter((a) => a.startsWith('--'))
    .map((a) => {
      const [k, ...v] = a.slice(2).split('=');
      return [k, v.join('=') || true];
    }),
);
const clicks = process.argv.slice(4).filter((a) => a.startsWith('--click=')).map((a) => a.slice(8));
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' }));
const page = await browser.newPage({ viewport: { width: 375, height: Number(process.env.SHOT_H ?? 812) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));
page.on('console', (m) => m.type() === 'error' && console.error('CONSOLE:', m.text()));
const seed = flags.seed ? fs.readFileSync(flags.seed, 'utf8') : null;
await page.addInitScript((s) => {
  if (s && !sessionStorage.getItem('seeded')) {
    localStorage.setItem('slovingo-save-v1', s);
    sessionStorage.setItem('seeded', '1');
  }
}, seed);
await page.goto(base + '#' + hash);
await page.waitForTimeout(Number(flags.wait ?? 900));
for (const c of clicks) {
  await page.locator(c).first().click();
  await page.waitForTimeout(Number(flags.clickwait ?? 700));
}
if (flags.scroll) {
  await page.evaluate((y) => document.querySelectorAll('.scroll').forEach((el) => (el.scrollTop = Number(y))), flags.scroll);
  await page.waitForTimeout(400);
}
fs.mkdirSync('screenshots', { recursive: true });
await page.screenshot({ path: `screenshots/${name}.png`, fullPage: !!flags.full });
await browser.close();
console.log('saved screenshots/' + name + '.png');
