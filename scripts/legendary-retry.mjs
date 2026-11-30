// Checks the Legendary fail path: a wrong first answer ends the run, account hearts are untouched, Try again restarts, End run exits.
// Usage (dev server running): node scripts/legendary-retry.mjs
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
const seed = fs.readFileSync('scripts/seeds/legendary.json', 'utf8');
await page.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('slovingo-save-v1', s); sessionStorage.setItem('seeded', '1'); } }, seed);
await page.goto('http://localhost:5173/#/legendary/u1l3');
await page.waitForTimeout(1500);
await page.getByRole('button', { name: /Start/ }).click();
await page.waitForTimeout(800);
const hearts0 = await page.evaluate(() => JSON.parse(localStorage.getItem('slovingo-save-v1')).state.hearts);
// answer the first exercise wrong
const ex = await page.evaluate(() => window.__ex);
console.log('first', ex.kind);
if (ex.kind === 'tiles') { await page.locator('[class*="bank"] button').first().click(); }
else if (ex.kind === 'type') await page.locator('textarea').fill('xyz');
await page.getByRole('button', { name: 'Check' }).click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'screenshots/play-legendary-wrong-sheet.png' });
await page.getByRole('button', { name: 'Got it' }).click();
await page.waitForTimeout(1200);
console.log('fail screen', await page.getByText('So close!').isVisible());
const hearts1 = await page.evaluate(() => JSON.parse(localStorage.getItem('slovingo-save-v1')).state.hearts);
console.log('account hearts', hearts0, '->', hearts1);
await page.getByRole('button', { name: 'Try again' }).click();
await page.waitForTimeout(1000);
console.log('retry: new run, ex', (await page.evaluate(() => window.__ex))?.kind, 'hash', page.url());
await page.getByRole('button', { name: 'Quit lesson' }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: 'screenshots/play-legendary-quit.png' });
await page.getByRole('button', { name: 'End run' }).click();
await page.waitForTimeout(800);
console.log('after quit', page.url(), 'errors', errs);
await browser.close();
