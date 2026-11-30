// Usage: node scripts/chars.mjs <prefix> : element screenshots of #zlatko and #cast on the dev page (for art review).
import { chromium } from '@playwright/test';
const prefix = process.argv[2] ?? 'chars';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 3 });
page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));
await page.goto('http://localhost:5173/#/dev');
await page.waitForTimeout(Number(process.env.WAIT ?? 1500));
for (const id of (process.env.IDS ?? 'zlatko,cast').split(',')) {
  const el = page.locator('#' + id);
  if (await el.count()) await el.screenshot({ path: `art/review/${prefix}-${id}.png`, animations: 'disabled' });
}
await browser.close();
