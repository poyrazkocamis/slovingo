// Plays Word rush start to finish and screenshots it at 375x812 (dev server must be running: npm run dev).
// Usage: node scripts/rush.mjs [--seed=scripts/seeds/rush.json]
// Round 1 and 2 are cleared, round 3 is failed on purpose; time is ended with the dev hook window.__rushTimeUp.
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const flag = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const seedFile = flag('seed', 'scripts/seeds/rush.json');
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const page = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const seed = fs.readFileSync(seedFile, 'utf8');
await page.addInitScript((s) => {
  if (!sessionStorage.getItem('seeded')) {
    localStorage.setItem('slovingo-save-v1', s);
    sessionStorage.setItem('seeded', '1');
  }
}, seed);
fs.mkdirSync('screenshots', { recursive: true });
const shot = async (name) => {
  await page.screenshot({ path: `screenshots/${name}.png` });
  console.log('saved screenshots/' + name + '.png');
};
const wait = (ms) => page.waitForTimeout(ms);

// Practice card
await page.goto(base + '#/practice');
await wait(900);
await page.getByText('Word rush').first().scrollIntoViewIfNeeded();
await page.evaluate(() => document.querySelectorAll('.scroll').forEach((el) => (el.scrollTop -= 120)));
await wait(400);
await shot('rush-practice-card');

await page.getByText('Word rush').first().click();
await wait(900);
await shot('rush-intro');
await page.getByRole('button', { name: 'Start' }).click();
await wait(500);
await shot('rush-countdown');
await wait(1800);

const boardIds = () => page.evaluate(() => [...document.querySelectorAll('button[data-side="L"]')].map((b) => b.dataset.id));
async function match(n) {
  for (let i = 0; i < n; i++) {
    const ids = await boardIds();
    const id = ids[i % ids.length];
    await page.locator(`button[data-side="L"][data-id="${id}"]`).click();
    await page.locator(`button[data-side="R"][data-id="${id}"]`).click();
    await wait(330);
  }
}
async function miss() {
  const ids = await boardIds();
  await page.locator(`button[data-side="L"][data-id="${ids[0]}"]`).click();
  await page.locator(`button[data-side="R"][data-id="${ids[1]}"]`).click();
}
const timeUp = () => page.evaluate(() => window.__rushTimeUp?.());

// Round 1: a few matches, a selected card, a miss, then clear it
await match(6);
const ids = await boardIds();
await page.locator(`button[data-side="L"][data-id="${ids[2]}"]`).click();
await wait(150);
await shot('rush-round');
await page.locator(`button[data-side="L"][data-id="${ids[2]}"]`).click(); // deselect
await miss();
await wait(170);
await shot('rush-miss');
await wait(800);
await match(7);
await wait(300);
await shot('rush-cleared-keep-going');
await timeUp();
await wait(1400);
await shot('rush-between');

// Round 2: clear it
await page.getByRole('button', { name: 'Go!' }).click();
await wait(2300);
await match(14);
await timeUp();
await wait(1200);
await page.getByRole('button', { name: 'Go!' }).click();
await wait(2300);

// Round 3: fail
await match(5);
await timeUp();
await wait(2600);
await shot('rush-results');
const st = await page.evaluate(() => JSON.parse(localStorage.getItem('slovingo-save-v1')).state);
console.log('rushBest', JSON.stringify(st.rushBest), 'xpTotal', st.xpTotal);
await page.getByRole('button', { name: 'Continue' }).click();
await wait(1600);
await shot('rush-after-continue');
console.log('url after continue', page.url());
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no page errors');
await browser.close();
