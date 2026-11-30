// Plays the pekarna adventure end to end at 375x812 and screenshots the key moments (needs `npm run dev`).
//   node scripts/play-adventure.mjs            (--realtime plays audio at 1x, default 4x)
// Seed: scripts/seeds/adventure.json (Units 1–6 done, so the adventure is open).
// Intro → scene with pins → price board → vitrina → coffee machine → Babica Marta (bonus, polite "In vi?") →
// Gregor: an off "Lahko noč!" first (he says "Prosim?", the option greys out), then the errand with one
// over-budget order (an English thought, not a red X) → end card with stars → results → the map node.
// Checks: the off reactions happened, all goals are done, saved with stars, words in SRS, no page errors.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import { ADVENTURE_BY_ID } from '../src/content/adventures.ts';

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--')) ?? 'adv-pekarna';
const adv = ADVENTURE_BY_ID[id];
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const seed = fs.readFileSync('scripts/seeds/adventure.json', 'utf8');
const shot = (name) => `screenshots/adv-${id.replace(/^adv-/, '')}-${name}.png`;

const launch = { args: ['--autoplay-policy=no-user-gesture-required'] };
const browser = await chromium.launch(launch).catch(() => chromium.launch({ ...launch, channel: 'chromium' })).catch(() => chromium.launch({ ...launch, channel: 'chrome' }));
fs.mkdirSync('screenshots', { recursive: true });

const page = await browser.newPage({ viewport: { width: 375, height: Number(process.env.SHOT_H ?? 812) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript((s) => {
  if (!sessionStorage.getItem('seeded')) {
    localStorage.setItem('slovingo-save-v1', s);
    sessionStorage.setItem('seeded', '1');
  }
}, seed);
if (!args.includes('--realtime')) await page.addInitScript(() => (globalThis.__slovingoAudioRate = 4));
const t0 = Date.now();

const replies = () => page.getByTestId('adv-replies');
const ready = () => page.waitForFunction(() => [...document.querySelectorAll('[data-testid="adv-replies"] button')].some((x) => !x.disabled), null, { timeout: 30000 });
const say = async (sl) => {
  await ready();
  await page.waitForTimeout(250);
  await replies().getByRole('button', { name: sl, exact: true }).click();
};
const roam = () => page.waitForFunction(() => !document.querySelector('[data-testid="adv-chat"]'), null, { timeout: 30000 });
const tap = async (hotspot) => {
  await page.locator(`[data-hotspot="${hotspot}"]`).click();
};
let offs = 0;
const off = async (sl, testId) => {
  await say(sl);
  await page.getByTestId(testId).waitFor({ timeout: 5000 });
  offs++;
  await page.waitForTimeout(500);
};

await page.goto(`${base}#/adventure/${id}`);
await page.getByTestId('adv-intro').waitFor();
await page.waitForTimeout(700);
await page.screenshot({ path: shot('intro') });
await page.getByRole('button', { name: 'Let’s go' }).click();
await page.waitForTimeout(900);
await page.screenshot({ path: shot('scene') });

// the price board
await tap('cenik');
await page.getByTestId('adv-board').waitFor();
await page.waitForTimeout(600);
await page.screenshot({ path: shot('board') });
await page.getByRole('button', { name: 'Got it' }).click();
await page.getByTestId('adv-board').waitFor({ state: 'detached' });

// the vitrina: tap the items to hear them
await tap('vitrina');
await page.getByTestId('adv-pick').waitFor();
for (const it of adv.hotspots.find((h) => h.id === 'vitrina').items) await page.getByTestId('adv-pick').getByRole('button', { name: new RegExp(`^${it.sl}`) }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: shot('vitrina') });
await page.getByRole('button', { name: 'Done' }).click();
await page.getByTestId('adv-pick').waitFor({ state: 'detached' });

// the coffee machine talks
await tap('kavomat');
await page.getByTestId('adv-toast').waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: shot('listen') });
await page.getByTestId('adv-toast').waitFor({ state: 'detached', timeout: 15000 });

// bonus: Babica Marta in the queue (vi)
await tap('marta');
await say('Dobro, hvala. In vi?');
await page.getByRole('button', { name: 'Continue' }).waitFor({ timeout: 30000 });
await page.waitForFunction(() => ![...document.querySelectorAll('[data-testid="adv-chat"] button')].find((b) => b.textContent === 'Continue')?.disabled, null, { timeout: 30000 });
await page.getByRole('button', { name: 'Continue' }).click();
await roam();

// Gregor: hello (an off one first)
await tap('gregor');
await ready();
await page.waitForTimeout(400);
await page.screenshot({ path: shot('dialogue') });
await off('Lahko noč!', 'adv-huh');
await page.screenshot({ path: shot('off') });
await ready();
if (!(await replies().getByRole('button', { name: 'Lahko noč!', exact: true }).isDisabled())) throw new Error('the off reply should be set aside');
await say('Dober dan!');
await say('En burek, prosim.');
await off('Kavo z mlekom, prosim.', 'adv-think');
await page.screenshot({ path: shot('budget') });
await say('Eno kavo, prosim.');
await say('To je vse, hvala.');
await say('Koliko stane?');
await ready();
await page.screenshot({ path: shot('price') });
await say('Izvolite.');
await say('Hvala, nasvidenje!');

await page.getByTestId('adv-end').waitFor({ timeout: 30000 });
await page.waitForTimeout(1800);
await page.screenshot({ path: shot('end') });
const stars = await page.locator('[data-stars]').getAttribute('data-stars');
await page.getByRole('button', { name: /^Continue/ }).click();
await page.waitForSelector('[data-phase="results"]');
await page.waitForTimeout(2600);
await page.screenshot({ path: shot('results') });

const save = JSON.parse(await page.evaluate(() => localStorage.getItem('slovingo-save-v1')));
const saved = !!save.state.lessons[id];
const savedStars = save.state.adventureStars?.[id];
const inSrs = adv.learn.every((w) => save.state.srs[w]);

// the map node and its popover
await page.goto(`${base}#/`);
const node = page.getByRole('button', { name: `Adventure: ${adv.title}` });
await node.waitFor();
await node.scrollIntoViewIfNeeded();
await page.evaluate(() => window.scrollBy(0, 120));
await node.click();
await page.waitForTimeout(700);
await page.screenshot({ path: shot('map') });

const ok = offs === 2 && saved && savedStars === Number(stars) && inSrs && errors.length === 0;
console.log(
  `${ok ? 'ok  ' : 'FAIL'} ${id}: ${offs} off reactions, ${stars} stars (saved ${savedStars}), saved ${saved}, words in SRS ${inSrs}, ${((Date.now() - t0) / 1000).toFixed(0)} s${errors.length ? `, errors: ${errors.join(' | ')}` : ''}`,
);
await browser.close();
process.exit(ok ? 0 : 1);
