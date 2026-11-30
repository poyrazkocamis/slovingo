// Plays the phone calls end to end at 375x812 and screenshots the key moments (needs `npm run dev`).
//   node scripts/play-call.mjs              (both calls)
//   node scripts/play-call.mjs call-luka    (one call; --realtime plays audio at 1x, default 4x)
// Seed: scripts/seeds/calls.json (Units 1–6 done, so both calls are open).
// Per call: ringing → Answer → caller lines play → on replies 1 and 3 an off reply is tapped first (the caller says
// "Kaj?" with a confused face, the option greys out), then the fitting one → "Call ended" → Continue → results →
// View transcript. Checks the confused reaction happened, the transcript lists every line, the call is saved
// and its words are in SRS, and no page errors.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import { CALLS, CALL_BY_ID } from '../src/content/calls.ts';

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const target = args.find((a) => !a.startsWith('--'));
const ids = target ? [target] : CALLS.map((c) => c.id);
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const seed = fs.readFileSync('scripts/seeds/calls.json', 'utf8');

const launch = { args: ['--autoplay-policy=no-user-gesture-required'] };
const browser = await chromium.launch(launch).catch(() => chromium.launch({ ...launch, channel: 'chromium' })).catch(() => chromium.launch({ ...launch, channel: 'chrome' }));
fs.mkdirSync('screenshots', { recursive: true });

let failed = false;
for (const id of ids) {
  const call = CALL_BY_ID[id];
  const page = await browser.newPage({ viewport: { width: 375, height: Number(process.env.SHOT_H ?? 812) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('slovingo-save-v1', s);
      sessionStorage.setItem('seeded', '1');
    }
  }, seed);
  if (!flag('--realtime')) await page.addInitScript(() => (globalThis.__slovingoAudioRate = 4));
  const t0 = Date.now();
  await page.goto(`${base}#/call/${id}`);
  await page.waitForSelector('[data-phase="ringing"]');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `screenshots/call-${id}-ringing.png` });

  await page.getByRole('button', { name: 'Answer' }).click();
  await page.waitForSelector('[data-phase="call"]');
  // mid-call: the caller is talking (sound bars on, caption up)
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `screenshots/call-${id}-talking.png` });

  const replies = call.beats.filter((b) => b.t === 'reply');
  let confusedSeen = 0;
  for (let k = 0; k < replies.length; k++) {
    const b = replies[k];
    const sheet = page.getByTestId('call-replies');
    await sheet.waitFor({ timeout: 30000 });
    const opt = (text) => sheet.locator('button', { hasText: text }).first();
    await opt(b.options[0]).waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="call-replies"] button')].some((x) => !x.disabled), null, { timeout: 30000 });
    await page.waitForTimeout(350); // let the sheet settle
    if (k === 0) await page.screenshot({ path: `screenshots/call-${id}-replies.png` });
    if (k === 0 || k === 2) {
      await opt(b.options[1]).click();
      await page.getByTestId('call-confused').waitFor({ timeout: 5000 });
      confusedSeen++;
      await page.waitForTimeout(450);
      if (k === 0) await page.screenshot({ path: `screenshots/call-${id}-confused.png` });
      await page.getByTestId('call-confused').waitFor({ state: 'detached', timeout: 15000 });
      await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="call-replies"] button')].some((x) => !x.disabled), null, { timeout: 15000 });
      if (!(await opt(b.options[1]).isDisabled())) throw new Error(`${id}: the off reply should be set aside`);
    }
    await opt(b.options[0]).click();
    if (k === 1) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: `screenshots/call-${id}-you.png` });
    }
  }

  await page.waitForSelector('[data-phase="ended"]', { timeout: 30000 });
  await page.waitForTimeout(700);
  const clockText = await page.getByTestId('call-clock').textContent();
  await page.screenshot({ path: `screenshots/call-${id}-ended.png` });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForSelector('[data-phase="results"]');
  await page.waitForTimeout(2600); // XP roll-up
  await page.screenshot({ path: `screenshots/call-${id}-results.png` });
  await page.getByRole('button', { name: 'View transcript' }).click();
  const tr = page.getByTestId('call-transcript');
  await tr.waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `screenshots/call-${id}-transcript.png` });
  const lines = await tr.locator('button').count();

  const save = JSON.parse(await page.evaluate(() => localStorage.getItem('slovingo-save-v1')));
  const saved = !!save.state.lessons[id];
  const inSrs = call.words.every((w) => save.state.srs[w]);
  const ok = confusedSeen === 2 && saved && inSrs && lines - 1 === call.beats.length && errors.length === 0;
  if (!ok) failed = true;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${id}: ${replies.length} replies, ${confusedSeen} confused reactions, ${lines - 1}/${call.beats.length} transcript lines, saved ${saved}, words in SRS ${inSrs}, ${clockText} on the call clock, ${((Date.now() - t0) / 1000).toFixed(0)} s in all${errors.length ? `, errors: ${errors.join(' | ')}` : ''}`,
  );
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
