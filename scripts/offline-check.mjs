// Verifies the production build works offline via the service worker.
// Usage: npm run build && npx vite preview --port 4173, then: node scripts/offline-check.mjs
import { chromium } from '@playwright/test';

const url = process.env.PREVIEW_URL ?? 'http://localhost:4173/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForTimeout(1500); // let precaching finish
await ctx.setOffline(true);
await page.reload();
await page.waitForTimeout(1500);
const text = await page.locator('body').innerText();
const ok = /Zlatko|Slovenian|Learn/i.test(text);
await page.screenshot({ path: 'screenshots/offline.png' });
console.log(ok ? 'OFFLINE OK' : 'OFFLINE FAILED', errors.length ? errors : '');
await browser.close();
process.exit(ok ? 0 : 1);
