// Renders app icons + iOS splash from the live Zlatko rig (dev server must be running).
// Usage: node scripts/brand.mjs
import { chromium } from '@playwright/test';

const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const browser = await chromium.launch();

async function render(hash, w, h, scale, out) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  await page.goto(base + '#' + hash);
  await page.waitForTimeout(1200); // let Zlatko settle into his idle pose
  await page.locator('#brand').screenshot({ path: out, animations: 'disabled' });
  await page.close();
  console.log('wrote', out);
}

await render('/dev/icon', 512, 512, 1, 'public/icon-512.png');
await render('/dev/icon', 512, 512, 192 / 512, 'public/icon-192.png');
await render('/dev/icon', 512, 512, 180 / 512, 'public/apple-touch-icon.png');
await render('/dev/splash', 375, 812, 3, 'public/splash-1125x2436.png');
await browser.close();
