// Sections page + unit colours at 375x812 (needs `npm run dev`).
// Uses scripts/seeds/sections.json (units 1–7 done, unit 8 half done; regenerate with `node scripts/make-sections-seed.ts`).
// Checks: the section divider links to #/sections, the A1 card shows progress, tapping the bubble shows English,
// every unit banner paints its own colour with readable text. Screenshots: screenshots/sections-*.png, map-colours-*.png.
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const seed = fs.readFileSync('scripts/seeds/sections.json', 'utf8');
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' }));
const fail = (msg) => {
  console.error('FAIL:', msg);
  process.exitCode = 1;
};

async function open(hash) {
  const page = await browser.newPage({ viewport: { width: 375, height: Number(process.env.SHOT_H ?? 812) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('seeded')) {
      // primer already answered, so the map isn't covered
      const save = JSON.parse(s);
      save.state.notifyPrimed = true;
      localStorage.setItem('slovingo-save-v1', JSON.stringify(save));
      sessionStorage.setItem('seeded', '1');
    }
  }, seed);
  await page.goto(base + '#' + hash);
  await page.waitForTimeout(1200);
  const dismiss = page.getByRole('button', { name: 'Dismiss' });
  if (await dismiss.count()) {
    await dismiss.first().click();
    await page.waitForTimeout(400);
  }
  return { page, errors };
}

// ── map: one shot per unit boundary, and the link to Sections
{
  const { page, errors } = await open('/');
  const sc = page.locator('.scroll').first();
  const banners = await page.evaluate(() => {
    const sc = document.querySelector('.scroll');
    return [...sc.querySelectorAll('section')].map((s) => {
      const b = s.querySelector('[class*="banner"]');
      const cs = b && getComputedStyle(b);
      return { top: s.offsetTop, bg: cs?.backgroundColor, color: cs?.color, title: s.querySelector('h2:not([class*="section"])')?.textContent };
    });
  });
  const bgs = banners.map((b) => b.bg);
  for (let i = 1; i < bgs.length; i++) if (bgs[i] === bgs[i - 1]) fail(`units ${i} and ${i + 1} share ${bgs[i]}`);
  console.log('unit banners:', banners.map((b, i) => `${i + 1} ${b.bg} / ${b.color}`).join(' | '));
  const shots = [
    ['map-colours-1', banners[1].top - 260], // unit 1 → 2
    ['map-colours-2', banners[4].top - 300], // unit 4 → 5
    ['map-colours-3', banners[6].top - 300], // unit 6 → 7
    ['map-colours-4', banners[7].top - 120], // unit 8 (current) with Zlatko
  ];
  for (const [name, y] of shots) {
    await sc.evaluate((el, y) => (el.scrollTop = y), y);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `screenshots/${name}.png` });
  }
  // a popover on a finished teran lesson (unit 7)
  await sc.evaluate((el, y) => (el.scrollTop = y), banners[6].top + 40);
  await page.waitForTimeout(500);
  await page.locator('section').nth(6).locator('button[aria-label]').filter({ hasNot: page.locator('[aria-label="Unit guidebook"]') }).nth(1).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'screenshots/map-colours-popover.png' });
  // section divider → #/sections
  await sc.evaluate((el) => (el.scrollTop = 0));
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /See all sections/ }).first().click();
  await page.waitForTimeout(800);
  if (!page.url().endsWith('#/sections')) fail(`divider went to ${page.url()}`);
  if (errors.length) fail(errors.join('\n'));
  await page.close();
}

// ── Sections page
{
  const { page, errors } = await open('/sections');
  const a1 = page.locator('section').first();
  const txt = await a1.innerText();
  if (!/YOU ARE HERE/i.test(txt) || !/43\/66/.test(txt) || !/7 of 12 units/.test(txt)) fail(`A1 card: ${txt}`);
  await page.getByRole('button', { name: /^Znam pozdraviti/ }).click();
  await page.waitForTimeout(700);
  if (!(await a1.innerText()).includes('I can say hello and order a coffee.')) fail('English not shown after tap');
  await page.screenshot({ path: 'screenshots/sections.png' });
  await page.locator('.scroll').first().evaluate((el) => (el.scrollTop = el.scrollHeight));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'screenshots/sections-all.png' });
  if (errors.length) fail(errors.join('\n'));
  await page.close();
}

await browser.close();
console.log(process.exitCode ? 'play-sections: FAILED' : 'play-sections: ok');
