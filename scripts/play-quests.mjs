// Monthly challenge + badges end to end at 375x812 (needs `npm run dev`). Writes the seeds, then:
//   1. Quests tab: the month intro sheet (first visit), the tab (challenge card, daily quests with wood/silver/gold
//      chests), the medallion grid and an earned medallion's sheet.
//   2. Profile: achievements (levels + progress) and the medallion row; opens a silver quest chest.
//   3. Lesson: plays u1l1 (scripts/play.mjs) at 19/20 quests with today's XP quest nearly done, so the Results chain
//      shows the quest slide, the month slide with the medallion earned, and the Modrec level-up.
//   node scripts/play-quests.mjs [--only=tab|profile|lesson]
// The clock is fixed (Mon 2026-12-14 15:00) so the month, today's quests and the seeds line up every run.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const only = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7);
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const CLOCK = '2026-12-14T15:00:00';
const TODAY = '2026-12-14';

const baseSeed = JSON.parse(fs.readFileSync('scripts/seeds/progress.json', 'utf8'));
function seed(name, state) {
  const out = { ...baseSeed, state: { ...baseSeed.state, name: 'Alex', dailyGoal: 20, lastOpen: Date.parse(CLOCK), ...state } };
  fs.writeFileSync(`scripts/seeds/quests-${name}.json`, JSON.stringify(out));
  return JSON.stringify(out);
}
const words = (n) => Object.fromEntries(Object.entries(baseSeed.state.srs).slice(0, n));
const tabSeed = seed('tab', {
  streak: { count: 12, best: 12, lastDay: TODAY, frozenDays: [] },
  xpByDay: { '2026-12-13': 30, [TODAY]: 25 },
  xpTotal: 640,
  legendaryCount: 2,
  leagueTop3: 1,
  dayStats: { day: TODAY, xp: 25, lessons: 1, perfects: 0, bestCombo: 6 },
  monthQuests: { '2026-12': 13, '2026-11': 22, '2026-10': 20, '2026-09': 9 },
  badges: [
    { id: 'month-2026-10', at: '2026-10-24' },
    { id: 'month-2026-11', at: '2026-11-21' },
  ],
  chests: [{ id: `quest-${TODAY}-1`, source: 'Quest: Get 5 in a row', tier: 'silver' }],
  claimedChests: [...baseSeed.state.claimedChests, `quest-${TODAY}-0`, `quest-${TODAY}-1`],
  srs: words(13),
});
// lesson: 19 quests this month; today's XP quest at 15/20 so one lesson finishes it (the 20th quest); 95 XP → Modrec 1
seed('lesson', {
  streak: { count: 4, best: 4, lastDay: '2026-12-13', frozenDays: [] },
  xpByDay: { '2026-12-13': 40, [TODAY]: 15 },
  xpTotal: 95,
  dayStats: { day: TODAY, xp: 15, lessons: 1, perfects: 0, bestCombo: 3 },
  monthQuests: { '2026-12': 19, '2026-11': 8 },
  badges: [],
  streakGoal: 7,
});

fs.mkdirSync('screenshots', { recursive: true });
let failed = false;
const fail = (m) => {
  failed = true;
  console.error('FAIL:', m);
};
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' }));

async function open(seedJson, hash, { intro = false } = {}) {
  const page = await browser.newPage({ viewport: { width: 375, height: Number(process.env.SHOT_H ?? 812) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.clock.setFixedTime(new Date(CLOCK));
  await page.addInitScript(
    ([s, intro]) => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('slovingo-save-v1', s);
        if (intro) localStorage.removeItem('slovingo-month-intro');
        else localStorage.setItem('slovingo-month-intro', '2026-12');
        sessionStorage.setItem('seeded', '1');
      }
    },
    [seedJson, intro],
  );
  await page.goto(base + '#' + hash);
  return { page, errors };
}
const scroller = (page) => page.locator('.scroll').first();

if (!only || only === 'tab') {
  const { page, errors } = await open(tabSeed, '/quests', { intro: true });
  const sheet = page.getByTestId('medal-sheet');
  await sheet.waitFor({ timeout: 8000 }).catch(() => fail('no month intro sheet'));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'screenshots/quests-intro.png' });
  await page.getByRole('button', { name: "Let's go!" }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'screenshots/quests-tab.png' });
  const count = await page.getByTestId('month-count').textContent();
  if (!/13 \/ 20/.test(count ?? '')) fail(`month count ${count}`);
  const tiers = await page.locator('[data-testid=quest-row] img[data-tier]').evaluateAll((els) => els.map((e) => e.getAttribute('data-tier')));
  if (tiers.join() !== 'wood,silver,gold') fail(`quest chest tiers ${tiers}`);
  await page.getByTestId('medal-grid').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'screenshots/quests-medallions.png' });
  const earned = await page.locator('[data-testid=medal-grid] [data-earned]').count();
  if (earned !== 2) fail(`earned medallions ${earned}`);
  await page.getByRole('button', { name: /Drava/ }).click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'screenshots/quests-medal-sheet.png' });
  // a reload must not show the intro again this month
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.evaluate(() => (location.hash = '#/'));
  await page.evaluate(() => (location.hash = '#/quests'));
  await page.waitForTimeout(800);
  if (await sheet.isVisible().catch(() => false)) fail('intro showed twice');
  if (errors.length) fail('tab errors: ' + errors.join(' | '));
  console.log('tab: ok, tiers', tiers.join(','), 'earned', earned);
  await page.close();
}

if (!only || only === 'profile') {
  const { page, errors } = await open(tabSeed, '/profile');
  await page.getByTestId('ach-ogenj').waitFor({ timeout: 8000 });
  await page.getByTestId('ach-ogenj').scrollIntoViewIfNeeded();
  await scroller(page).evaluate((el) => el.scrollBy(0, 140));
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'screenshots/quests-profile-achievements.png' });
  const levels = await page.locator('[data-testid^=ach-]').evaluateAll((els) => Object.fromEntries(els.map((e) => [e.dataset.testid.slice(4), Number(e.dataset.level)])));
  const want = { ogenj: 2, modrec: 3, besednjak: 1, legenda: 1, prvak: 1 };
  for (const [k, v] of Object.entries(want)) if (levels[k] !== v) fail(`${k} level ${levels[k]} (want ${v})`);
  await page.getByTestId('profile-medals').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'screenshots/quests-profile-medals.png' });
  // the silver quest chest waiting on Profile
  await page.getByRole('button', { name: /unopened chest/ }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'screenshots/quests-chest-silver.png' });
  if (!(await page.getByText('Silver chest!').isVisible())) fail('silver chest title missing');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await page.waitForTimeout(2800);
  await page.screenshot({ path: 'screenshots/quests-chest-silver-open.png' });
  await page.getByRole('button', { name: 'Collect' }).click();
  if (errors.length) fail('profile errors: ' + errors.join(' | '));
  console.log('profile: levels', JSON.stringify(levels));
  await page.close();
}

if (!only || only === 'lesson') {
  const out = execFileSync('node', ['scripts/play.mjs', 'u1l1', '--seed=scripts/seeds/quests-lesson.json', `--clock=${CLOCK}`, '--prefix=quests-lesson', '--fakemic=right'], { encoding: 'utf8' });
  console.log(out.split('\n').filter((l) => /ERRORS|steps/.test(l)).join('\n'));
  if (/ERRORS/.test(out)) fail('lesson errors');
  const after = fs.readdirSync('screenshots').filter((f) => /^quests-lesson-after-\d+\.png$/.test(f)).sort();
  console.log('lesson: slides after results', after.join(', '));
  // keep the slides after the results; drop the exercise shots (play.mjs's business)
  for (const f of fs.readdirSync('screenshots')) if (f.startsWith('quests-lesson-') && !/^quests-lesson-(results|after-\d+)\.png$/.test(f)) fs.rmSync('screenshots/' + f);
  if (after.length < 3) fail('expected quest, month and achievement slides');
}

await browser.close();
if (failed) process.exit(1);
console.log('play-quests: all good');
