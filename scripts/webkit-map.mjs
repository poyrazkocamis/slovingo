// WebKit (Safari engine) screenshots of the map, at an iPhone 12 mini profile with Safari's bars (375 × 630 by default).
// Usage (dev server running): node scripts/webkit-map.mjs <outName> [--seed=scripts/seeds/progress.json] [--scroll=px] [--tap=Start]
import { webkit, devices } from '@playwright/test';
import fs from 'node:fs';

const [name = 'map'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const H = Number(process.env.SHOT_H ?? 630);
const browser = await webkit.launch();
const ctx = await browser.newContext({ ...devices['iPhone 12 Mini'], viewport: { width: 375, height: H } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));
const seed = fs.readFileSync(flags.seed ?? 'scripts/seeds/progress.json', 'utf8');
await page.addInitScript((s) => {
  if (!sessionStorage.getItem('seeded')) {
    localStorage.setItem('slovingo-save-v1', s);
    sessionStorage.setItem('seeded', '1');
  }
}, seed);
await page.goto(base + '#' + (flags.hash ?? '/'));
await page.waitForTimeout(1800);
if (flags.scroll) {
  await page.evaluate((y) => document.querySelectorAll('.scroll').forEach((el) => (el.scrollTop = Number(y))), flags.scroll);
  await page.waitForTimeout(700);
}
fs.mkdirSync('screenshots/webkit', { recursive: true });
await page.screenshot({ path: `screenshots/webkit/${name}.png` });
const m = await page.evaluate(() => {
  const n = document.querySelector('button[class*=_node_]');
  const f = n?.querySelector('[class*=nodeFace]');
  const r = (e) => e && (({ width, height }) => ({ width, height }))(e.getBoundingClientRect());
  return { node: r(n), face: r(f), page: document.scrollingElement.scrollHeight - innerHeight };
});
console.log(JSON.stringify(m));
await browser.close();
