// Screenshots a story mid-playback: the karaoke highlight and the speaker's head (needs `npm run dev`).
//   node scripts/karaoke-shot.mjs [storyId] [lines]
// Taps Continue through the first `lines` lines (default 3; stops at the first challenge) and, for each line,
// grabs frames while its clip plays. Saves screenshots/story-karaoke-<storyId>-<line>-<frame>.png and prints
// the karaoke state (grey / lit / said words) seen in each frame, so a run without audio shows up as "no highlight".
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const [id = 'story-gregor', linesArg = '3'] = process.argv.slice(2);
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const seed = fs.readFileSync('scripts/seeds/progress.json', 'utf8');
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' }));
const page = await browser.newPage({ viewport: { width: 375, height: Number(process.env.SHOT_H ?? 812) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript((s) => {
  if (!sessionStorage.getItem('seeded')) {
    localStorage.setItem('slovingo-save-v1', s);
    sessionStorage.setItem('seeded', '1');
  }
}, seed);
await page.goto(`${base}#/story/${id}`);
// a tap first, so the audio element is unlocked like on the phone
await page.mouse.click(5, 400);
await page.waitForTimeout(500);

const state = () =>
  page.evaluate(() => {
    const cls = (c) => document.querySelectorAll(`[class*="${c}"]`).length;
    const now = document.querySelector('[class*="kNow"]')?.textContent?.trim() ?? null;
    const head = [...document.querySelectorAll('[data-mood][role="img"]')].pop()?.getAttribute('aria-label') ?? null;
    return { said: cls('kSaid'), now, next: cls('kNext'), head };
  });

let lit = 0;
const n = Number(linesArg);
for (let line = 1; line <= n; line++) {
  for (let f = 0; f < 6; f++) {
    await page.waitForTimeout(f === 0 ? 350 : 170);
    const st = await state();
    if (st.now) lit++;
    console.log(`line ${line} frame ${f}:`, JSON.stringify(st));
    await page.screenshot({ path: `screenshots/story-karaoke-${id}-${line}-${f}.png` });
  }
  const cont = page.locator('button', { hasText: /^Continue$/ }).first();
  if (!(await cont.isEnabled())) break;
  await page.waitForTimeout(900);
  await cont.click();
}
await browser.close();
console.log(lit ? `karaoke lit in ${lit} frames` : 'no karaoke highlight seen (no audio in this browser?)');
if (errors.length) {
  console.error('page errors:', errors);
  process.exit(1);
}
