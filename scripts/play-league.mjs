// League upgrades end to end at 375x812 (needs `npm run dev`). Writes the seeds, then:
//   1. table: Bled League mid-week, medals + promotion and demotion zones (top and scrolled)
//   2. interstitial: plays lesson u1l1 (scripts/play.mjs) a few XP behind a rival, so "You moved up to #N!" shows
//   3. week end: opens the app on the next Monday with a promoted / demoted / summit save, screenshots the result,
//      taps Continue and checks the saved tier and the League tab title.
//   node scripts/play-league.mjs [--only=table|nudge|weekend]
// Dates are fixed with Playwright's clock (Wed 2026-12-02 18:00 for the week, Mon 2026-12-07 10:00 for week end),
// so the seeds' xpByDay and the simulated (LOCAL-ONLY) rivals line up every run.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const only = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7);
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const WEEK = '2026-11-30';
const MIDWEEK = '2026-12-02T18:00:00';
const NEXT_MONDAY = '2026-12-07T10:00:00';
const TIERS = ['Pohorje', 'Bled', 'Piran', 'Zlatorog'].map((name) => ({ name }));

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' }));
// the league module is TypeScript with extensionless imports: let the dev server load it and ask it for rival XP
const calc = await browser.newPage();
await calc.goto(base);
/** Rival XP at `when` (ISO) in `tier`, highest first; 'END' = the last moment of WEEK. */
async function rivalXps(when, tier) {
  return calc.evaluate(
    async ([when, tier, week]) => {
      const L = await import('/src/lib/league.ts');
      const at = when === 'END' ? L.weekEnd(week) : new Date(when);
      return new L.LocalLeagueSource().standings(-1, at, tier).filter((r) => !r.isYou).map((r) => r.xp);
    },
    [when, tier, WEEK],
  );
}

const baseSeed = JSON.parse(fs.readFileSync('scripts/seeds/progress.json', 'utf8'));
function seed(name, state) {
  const out = { ...baseSeed, state: { ...baseSeed.state, name: 'Alex', streak: { count: 6, best: 6, lastDay: '2026-12-01', frozenDays: [] }, ...state } };
  fs.writeFileSync(`scripts/seeds/league-${name}.json`, JSON.stringify(out));
  return JSON.stringify(out);
}

// 1. table: Bled (tier 1), you around rank 6 so both zones and you are on the first screens
const bled = await rivalXps(MIDWEEK, 1);
const tableXp = Math.round((bled[4] + bled[5]) / 2);
const tableSeed = seed('table', { leagueTier: 1, lastLeagueWeek: WEEK, xpByDay: { '2026-12-01': tableXp - 20, '2026-12-02': 20 } });
// 2. nudge: 4 XP behind the rival at rank 4, so one lesson moves you up (into the promotion zone if it's far enough)
const nudgeXp = bled[3] - 4;
seed('nudge', { leagueTier: 1, lastLeagueWeek: WEEK, xpByDay: { '2026-12-01': nudgeXp }, streak: { count: 6, best: 6, lastDay: '2026-12-01', frozenDays: [] } });
// 3. week end (opened on Monday 12-07): finished #2 in Pohorje / #10 in Piran / #1 in Zlatorog
const poh = await rivalXps('END', 0);
await calc.close();
const weekendSeeds = {
  promoted: seed('promoted', { leagueTier: 0, lastLeagueWeek: WEEK, xpByDay: { '2026-12-03': poh[0] - 3 }, streak: { count: 7, best: 7, lastDay: '2026-12-06', frozenDays: [] } }),
  demoted: seed('demoted', { leagueTier: 2, lastLeagueWeek: WEEK, xpByDay: { '2026-12-03': 10 }, streak: { count: 7, best: 7, lastDay: '2026-12-06', frozenDays: [] } }),
  summit: seed('summit', { leagueTier: 3, lastLeagueWeek: WEEK, xpByDay: { '2026-12-03': 2500 }, streak: { count: 7, best: 7, lastDay: '2026-12-06', frozenDays: [] } }),
};
const expect = { promoted: { tier: 1, outcome: 'promoted' }, demoted: { tier: 1, outcome: 'demoted' }, summit: { tier: 3, outcome: 'stayed' } };

fs.mkdirSync('screenshots', { recursive: true });
let failed = false;
const fail = (m) => {
  failed = true;
  console.error('FAIL:', m);
};

async function open(seedJson, clock, hash) {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date(clock));
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('slovingo-save-v1', s);
      sessionStorage.setItem('seeded', '1');
    }
  }, seedJson);
  await page.goto(base + '#' + hash);
  return { page, errors };
}

if (!only || only === 'table') {
  const { page, errors } = await open(tableSeed, MIDWEEK, '/league');
  await page.getByTestId('league-table').waitFor();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: 'screenshots/league-table.png' });
  const zones = await page.locator('[data-zone]').evaluateAll((els) => els.map((e) => e.getAttribute('data-zone')));
  const medals = await page.locator('[data-testid="league-table"] svg[role="img"]').count();
  if (zones.join() !== 'up,down') fail('table zones: ' + zones);
  if (medals !== 3) fail('medals: ' + medals);
  if ((await page.getByTestId('league-title').textContent()) !== 'Bled League') fail('title');
  await page.locator('[data-you]').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector('.scroll')?.scrollBy(0, 160));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'screenshots/league-table-bottom.png' });
  if (errors.length) fail('table page errors: ' + errors.join(' | '));
  console.log('table ok:', { tableXp, zones, medals });
  await page.close();
}

if (!only || only === 'nudge') {
  // the real lesson flow: play.mjs answers every exercise and screenshots the slides after the results
  const out = execFileSync('node', ['scripts/play.mjs', 'u1l1', '--seed=scripts/seeds/league-nudge.json', `--clock=${MIDWEEK}`, '--prefix=league-lesson', '--fakemic=right'], { encoding: 'utf8' });
  const nudgeShots = fs.readdirSync('screenshots').filter((f) => f.startsWith('league-lesson-after-'));
  console.log(out.split('\n').filter((l) => /ERRORS|steps/.test(l)).join('\n'));
  if (/ERRORS/.test(out)) fail('lesson errors');
  // the interstitial is the first slide after the results
  if (!fs.existsSync('screenshots/league-lesson-after-1.png')) fail('no slide after results');
  else fs.copyFileSync('screenshots/league-lesson-after-1.png', 'screenshots/league-nudge.png');
  console.log('nudge: shots', nudgeShots.join(', '), '(kept as league-nudge.png = after-1); you had', nudgeXp, 'XP, rank-4 rival', bled[3]);
  // the lesson's own exercise shots are play.mjs's business: keep only the interstitial
  for (const f of fs.readdirSync('screenshots')) if (f.startsWith('league-lesson-')) fs.rmSync('screenshots/' + f);
}

if (!only || only === 'weekend') {
  for (const [name, s] of Object.entries(weekendSeeds)) {
    const { page, errors } = await open(s, NEXT_MONDAY, '/');
    const screen = page.getByTestId('league-weekend');
    await screen.waitFor({ timeout: 8000 }).catch(() => fail(`${name}: no week-end screen`));
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `screenshots/league-weekend-${name}.png` });
    const outcome = await screen.getAttribute('data-outcome').catch(() => null);
    if (outcome !== expect[name].outcome) fail(`${name}: outcome ${outcome}`);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForTimeout(600);
    if (await screen.isVisible().catch(() => false)) fail(`${name}: screen did not close`);
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('slovingo-save-v1')).state);
    if (st.leagueTier !== expect[name].tier || st.lastLeagueWeek !== '2026-12-07' || st.leagueResult) fail(`${name}: saved ${JSON.stringify({ t: st.leagueTier, w: st.lastLeagueWeek, r: st.leagueResult })}`);
    await page.evaluate(() => (location.hash = '#/league'));
    await page.getByTestId('league-title').waitFor();
    const title = await page.getByTestId('league-title').textContent();
    if (title !== `${TIERS[expect[name].tier].name} League`) fail(`${name}: league tab says ${title}`);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `screenshots/league-after-${name}.png` });
    // reload: the result must not come back (last: Playwright's fixed clock stalls animation frames after a reload)
    await page.reload();
    await page.waitForTimeout(1200);
    if (await screen.isVisible().catch(() => false)) fail(`${name}: came back after reload`);
    if (errors.length) fail(`${name} page errors: ` + errors.join(' | '));
    console.log(`weekend ${name} ok: tier ${st.leagueTier}, "${title}"`);
    await page.close();
  }
}

await browser.close();
if (failed) process.exit(1);
console.log('league: all good');
