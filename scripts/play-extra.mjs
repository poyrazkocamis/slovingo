// Plays a story or podcast end to end at 375x812 and screenshots the key moments (needs `npm run dev`).
//   node scripts/play-extra.mjs story-nika
//   node scripts/play-extra.mjs pod-zlatorog
//   node scripts/play-extra.mjs story-tea --ladder-shots   (screenshots of every question-ladder beat: asked, wrong try, solved)
//   node scripts/play-extra.mjs story-nika --cantlisten    (presses "Can't listen now" on "Form the sentence you hear")
//   node scripts/play-extra.mjs all                        (every story, one after another; exits 1 if any fails)
//   node scripts/play-extra.mjs pods                       (every radio episode; audio at 4x, --realtime for 1x, --shots to keep screenshots)
// Story: taps Continue, answers every challenge (wrong guesses allowed), solves the pairs.
//   Question-ladder beats: true/false, "which part means", "missing phrase" and "why" take the first card
//   (often wrong, then the next); "form the sentence you hear" is built wrong once, checked, then built right.
// Radio episode: starts the show, sits through the warm-up words, solves the audio match pairs, listens (forward is
//   disabled at the live point, so audio runs at 4x unless --realtime), answers every question (first card first, so
//   some wrong tries happen), finishes, then opens and closes the transcript.
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const target = args.find((a) => !a.startsWith('--')) ?? 'story-nika';
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const seed = fs.readFileSync('scripts/seeds/progress.json', 'utf8');

const ALL_STORIES = [
  'story-nika', 'story-marta', 'story-tea', 'story-gregor', 'story-luka', 'story-dorm', 'story-market', 'story-faculty', 'story-weekend',
  'story-kitchen', 'story-lent-cafe', 'story-last-bus', 'story-jacket', 'story-cold', 'story-rain', 'story-photos', 'story-day',
];
const ALL_PODS = ['pod-ti-vi', 'pod-zlatorog', 'pod-bus', 'pod-maribor', 'pod-kava', 'pod-zastava', 'pod-vikend', 'pod-a1'];
const ids = target === 'all' ? ALL_STORIES : target === 'pods' ? ALL_PODS : [target];

const launch = { args: ['--autoplay-policy=no-user-gesture-required'] };
const browser = await chromium.launch(launch).catch(() => chromium.launch({ ...launch, channel: 'chromium' })).catch(() => chromium.launch({ ...launch, channel: 'chrome' }));
fs.mkdirSync('screenshots', { recursive: true });

async function playOne(id) {
  const kind = id.startsWith('pod-') ? 'podcast' : 'story';
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('slovingo-save-v1', s);
      sessionStorage.setItem('seeded', '1');
    }
  }, seed);
  if (!flag('--realtime')) await page.addInitScript(() => (globalThis.__slovingoAudioRate = 4));
  await page.goto(`${base}#/${kind}/${id}`);
  await page.waitForTimeout(1200);
  const quiet = (target === 'all' || (target === 'pods' && !flag('--shots'))) && !flag('--ladder-shots');
  const shot = (n) => (quiet ? Promise.resolve() : page.screenshot({ path: `screenshots/${kind}-${id}-${n}.png` }));
  const ladderShot = (n) => (flag('--ladder-shots') ? page.screenshot({ path: `screenshots/${kind}-${id}-ladder-${n}.png` }) : Promise.resolve());
  await shot('start');

  const btn = (text) => page.locator('button', { hasText: text }).first();
  const enabled = async (loc) => (await loc.count()) > 0 && (await loc.isEnabled());

  let shots = 0;
  let gapShot = false;
  const ladderSeen = {};
  const ladder = { tf: 0, chunk: 0, missing: 0, why: 0, hear: 0 };
  const radio = { warm: false, match: false, studio: false, guest: false, q: {}, transcript: false };
  for (let step = 0; step < (kind === 'story' ? 200 : 900); step++) {
    if (kind === 'story' && (await page.locator('text=/complete!/').count())) break;
    if (kind === 'story') {
      const cont = page.locator('button', { hasText: /^(Continue|Finish story)$/ }).first();
      if (await enabled(cont)) {
        await cont.click();
        await page.waitForTimeout(350);
        continue;
      }
      // question ladder: the newest beat with live controls
      const lad = page.locator('[data-beat]').last();
      if ((await lad.count()) && (await lad.locator('button:not([disabled])').count())) {
        const type = await lad.getAttribute('data-beat');
        const n = (ladderSeen[type] = (ladderSeen[type] ?? 0) + 1);
        const tag = `${type}${n > 1 ? n : ''}`;
        if (type === 'hear') {
          ladder.hear++;
          await page.waitForTimeout(300);
          if (flag('--cantlisten')) {
            const cant = lad.locator('button', { hasText: /listen now/ });
            if (await cant.count()) await cant.click();
            await page.waitForTimeout(250);
          }
          await ladderShot(tag);
          const sl = await lad.getAttribute('data-sl');
          const words = sl.replace(/[.,!?;:]/g, ' ').split(/\s+/).filter(Boolean);
          const bank = lad.locator('[class*="wordBank"] button');
          const slots = lad.locator('[class*="hearSlots"] button');
          const check = page.locator('[class*="footer"] button', { hasText: /^Check$/ }); // the footer button checks
          // wrong once: the bank's first tiles in bank order (or reversed words if that happens to be right)
          for (let i = 0; i < words.length && (await bank.count()); i++) await bank.first().click();
          await page.waitForTimeout(250);
          const built = await slots.allInnerTexts();
          if (built.join(' ').toLowerCase() !== words.join(' ').toLowerCase()) {
            await check.click();
            await page.waitForTimeout(250);
            await ladderShot(`${tag}-wrong`);
            await page.waitForTimeout(500);
          }
          while (await slots.count()) {
            await slots.first().click();
            await page.waitForTimeout(80);
          }
          for (const w of words) {
            await lad.locator('[class*="wordBank"] button').filter({ hasText: new RegExp(`^${w}$`) }).first().click();
            await page.waitForTimeout(120);
          }
          await ladderShot(`${tag}-built`);
          if (await check.count()) await check.click();
          await page.waitForTimeout(500);
          await ladderShot(`${tag}-solved`);
          continue;
        }
        ladder[type]++;
        await ladderShot(tag);
        const sel = type === 'tf' ? 'button[class*="tfCard"]' : type === 'chunk' ? 'button[class*="chunk"]' : 'button[class*="choice"]';
        if (type === 'chunk') {
          // one wrong tap, then the right chunk: only the tapped one should stay red
          const answer = await lad.getAttribute('data-answer');
          const exact = new RegExp(`^\\s*${answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);
          const wrong = lad.locator(`${sel}:not([disabled])`).filter({ hasNotText: exact });
          if (await wrong.count()) {
            await wrong.first().click();
            await page.waitForTimeout(450);
            await ladderShot(`${tag}-wrong`);
          }
          await lad.locator(sel).filter({ hasText: exact }).first().click();
          await page.waitForTimeout(450);
          await ladderShot(`${tag}-solved`);
          continue;
        }
        for (let tries = 0; tries < 5; tries++) {
          const live = lad.locator(`${sel}:not([disabled])`);
          if (!(await lad.count()) || !(await live.count())) break;
          await live.first().click();
          await page.waitForTimeout(450);
          if (tries === 0 && (await lad.count()) && (await lad.locator(`${sel}:not([disabled])`).count())) await ladderShot(`${tag}-wrong`);
        }
        await ladderShot(`${tag}-solved`);
        continue;
      }
      // multiple choice / say
      const choice = page.locator('button[class*="choice"]:not([disabled])');
      if (await choice.count()) {
        if (shots++ < 3) await shot('challenge-' + shots);
        await choice.first().click();
        await page.waitForTimeout(450);
        continue;
      }
      const word = page.locator('[class*="wordBank"] button:not([disabled])');
      if (await word.count()) {
        if (!gapShot) {
          gapShot = true;
          await shot('gap');
        }
        await word.first().click();
        await page.waitForTimeout(450);
        continue;
      }
      // pairs: brute-force left x right
      const cols = page.locator('[class*="matchCol"]');
      if ((await cols.count()) === 2) {
        await shot('pairs');
        const n = await cols.nth(0).locator('button').count();
        for (let a = 0; a < n; a++)
          for (let b = 0; b < n; b++) {
            if ((await cols.count()) < 2) break;
            const L = cols.nth(0).locator('button').nth(a);
            const R = cols.nth(1).locator('button').nth(b);
            if (!(await L.isEnabled()) || !(await R.isEnabled())) continue;
            await L.click();
            await R.click();
            await page.waitForTimeout(650);
          }
        continue;
      }
      await page.waitForTimeout(300);
    } else {
      // results: view the transcript once, then stop
      const view = btn('View transcript');
      if (await view.count()) {
        await page.waitForTimeout(1600);
        await shot('results');
        await view.click();
        await page.waitForTimeout(900);
        radio.transcript = (await page.locator('text=Review the episode').count()) > 0;
        await shot('transcript');
        await page.locator('button[aria-label="Close transcript"]').click();
        await page.waitForTimeout(600);
        break;
      }
      const finish = btn('Finish episode');
      if (await finish.count()) {
        await shot('end');
        await finish.click();
        await page.waitForTimeout(800);
        continue;
      }
      const start = btn('Start the show');
      if (await start.count()) {
        await shot('cover');
        await start.click();
        await page.waitForTimeout(400);
        continue;
      }
      // warm-up pairs: brute-force left x right
      const cols = page.locator('[class*="matchCol"]');
      if ((await cols.count()) === 2) {
        radio.match = true;
        await shot('warmup-match');
        const n = await cols.nth(0).locator('button').count();
        for (let a = 0; a < n; a++)
          for (let b = 0; b < n; b++) {
            if ((await cols.count()) < 2) break;
            const L = cols.nth(0).locator('button').nth(a);
            const R = cols.nth(1).locator('button').nth(b);
            if (!(await L.isEnabled()) || !(await R.isEnabled())) continue;
            try {
              await L.click({ timeout: 3000 });
              await R.click({ timeout: 3000 });
            } catch {
              break; // the round finished and the panel moved on
            }
            await page.waitForTimeout(650);
          }
        continue;
      }
      if ((await page.locator('[data-phase="warmup"]').count()) && !radio.warm) {
        radio.warm = true;
        await page.waitForTimeout(1500);
        await shot('warmup');
        continue;
      }
      // a question beat
      const q = page.locator('[data-q]').first();
      if ((await q.count()) && (await q.locator('button:not([disabled])').count())) {
        const type = await q.getAttribute('data-q');
        const n = (radio.q[type] = (radio.q[type] ?? 0) + 1);
        await page.waitForTimeout(500);
        if (n === 1) await shot(`question-${type}`);
        const sel = type === 'hear3' ? 'button[data-chip]' : type === 'tf' ? 'button[class*="tfCard"]' : 'button[class*="option"]';
        for (let tries = 0; tries < 6; tries++) {
          const live = q.locator(`${sel}:not([disabled])`);
          if (!(await q.count()) || !(await live.count())) break;
          await live.first().click();
          await page.waitForTimeout(300);
          if (n === 1 && tries === 0 && (await q.count()) && (await q.locator(`${sel}[class*="Wrong"]`).count())) await shot(`question-${type}-wrong`);
        }
        if (n === 1 && (await q.count())) await shot(`question-${type}-solved`);
        await page.waitForTimeout(900);
        continue;
      }
      if (!radio.studio && (await page.locator('button[aria-label="Pause"]').count())) {
        radio.studio = true;
        await page.waitForTimeout(800);
        await shot('studio');
        continue;
      }
      // a guest line: the bubble is in (not fading out) and the on-air label names the guest, not Zlatko
      if (!radio.guest && (await page.locator('[data-guest]').count()) && (await page.locator('text=/^(?!Zlatko).+ is talking$/').count())) {
        radio.guest = true;
        await shot('studio-guest');
        continue;
      }
      // paused by something else (should not happen): press play
      const play = page.locator('button[aria-label="Play"]');
      if (await play.count()) {
        await play.click();
        await page.waitForTimeout(300);
        continue;
      }
      await page.waitForTimeout(300);
    }
  }
  if (kind === 'story') {
    await page.waitForTimeout(2200);
    await shot('results');
  }
  const done = await page.evaluate((id) => !!JSON.parse(localStorage.getItem('slovingo-save-v1') ?? '{}').state?.lessons?.[id], id);
  const used = Object.entries(ladder).filter(([, n]) => n).map(([k, n]) => `${k}×${n}`).join(' ');
  const radioOk = kind === 'story' || (radio.warm && radio.match && radio.transcript && ['hear3', 'tf', 'gist'].every((t) => radio.q[t]));
  const qs = Object.entries(radio.q).map(([k, n]) => `${k}x${n}`).join(' ');
  console.log(
    `${id}: ${done ? 'recorded as complete' : 'NOT recorded'}${kind === 'story' ? ` · ladder ${used || 'none'}` : ` · warm-up ${radio.warm && radio.match ? 'ok' : 'MISSING'} · questions ${qs || 'none'} · transcript ${radio.transcript ? 'ok' : 'MISSING'}`}${errors.length ? ' · errors: ' + errors.join(' | ') : ''}`,
  );
  await page.close();
  return done && radioOk && !errors.length;
}

let ok = true;
for (const id of ids) ok = (await playOne(id)) && ok;
await browser.close();
if (!ok) process.exit(1);
