// Autoplays a lesson against the dev server and screenshots each exercise kind.
// Usage: node scripts/play.mjs <lessonId|practice|legendary:lessonId> [--wrong=N] [--prefix=name] [--seed=file]
// --clock=<ISO> fixes the page's Date (league seeds); the league interstitial is one of the after-N shots.
// legendary:<id> plays the Legendary replay (intro, run, halfway slide, pass or fail; --wrong=N fails the run at step N).
// skip:<unitId> plays the unit skip test from the map's "Jump here?" (map, intro, run, pass or fail; --wrong=0,1,2,3,4 fails it).
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const arg = process.argv[2] ?? 'u1l1';
const legendary = arg.startsWith('legendary:');
const skip = arg.startsWith('skip:');
// refresh / weak: start on the Practice tab and open the Daily refresh / Weak spot card (seed: scripts/seeds/refresh.json)
const fromPractice = arg === 'refresh' || arg === 'weak';
const lessonId = legendary ? arg.slice(10) : skip ? arg.slice(5) : arg;
const flags = Object.fromEntries(process.argv.slice(3).map((a) => a.replace(/^--/, '').split('=')));
const wrongAt = new Set((flags.wrong ?? '').split(',').filter(Boolean).map(Number));
const prefix = flags.prefix ?? `play-${legendary ? 'legendary-' : skip ? 'skip-' : ''}${lessonId}`;
const base = process.env.SHOT_URL ?? 'http://localhost:5173/';

// falls back to the full Chromium build, then installed Chrome, when Playwright's own browser can't start
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' }));
const page = await browser.newPage({ viewport: { width: 375, height: Number(process.env.SHOT_H ?? 812) }, deviceScaleFactor: 2, hasTouch: true });
// --clock=2026-12-02T18:00 fixes Date (timers keep running): for date-dependent seeds like the league ones
if (flags.clock) await page.clock.setFixedTime(new Date(flags.clock));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const seed = flags.seed ? fs.readFileSync(flags.seed, 'utf8') : JSON.stringify({ state: { onboarded: true }, version: 0 });
await page.addInitScript((s) => {
  if (!sessionStorage.getItem('seeded')) {
    localStorage.setItem('slovingo-save-v1', s);
    sessionStorage.setItem('seeded', '1');
  }
}, seed);
// --fakemic=wrong|right|unavailable|denied: a fake speech recogniser (headless Chrome has none) so speaking exercises can be tested
if (flags.fakemic)
  await page.addInitScript((mode) => {
    class FakeRec {
      lang = '';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onresult = null;
      onerror = null;
      onend = null;
      start() {
        // --fakemic=unavailable / denied: the errors iOS Safari gives (Dictation off or no Slovenian / mic refused)
        if (mode === 'unavailable' || mode === 'denied')
          return setTimeout(() => {
            this.onerror?.({ error: mode === 'denied' ? 'not-allowed' : 'service-not-allowed' });
            this.onend?.();
          }, 200);
        setTimeout(() => {
          const said = mode === 'right' ? (window.__ex?.text ?? '') : 'banana banana banana';
          this.onresult?.({ results: [Object.assign([{ transcript: said }], { isFinal: true })] });
          this.onend?.();
        }, 300);
      }
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = FakeRec;
  }, flags.fakemic);
const savedState = () => page.evaluate(() => JSON.parse(localStorage.getItem('slovingo-save-v1')).state);
fs.mkdirSync('screenshots', { recursive: true });
if (skip) {
  // start on the map: the "Jump here?" button under the first locked unit's banner opens the test
  await page.goto(base + '#/');
  await page.waitForTimeout(1500);
  const jump = page.getByRole('button', { name: /Jump here/ }).first();
  await jump.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector('[class*=scroll]')?.scrollBy(0, -120));
  await page.waitForTimeout(700);
  await page.screenshot({ path: `screenshots/${prefix}-map-jump.png` });
  await jump.click();
  await page.waitForTimeout(1600);
  if (!(await page.evaluate((id) => location.hash === '#/skip/' + id, lessonId))) throw new Error('Jump here? did not open #/skip/' + lessonId + ', got ' + (await page.evaluate(() => location.hash)));
  await page.screenshot({ path: `screenshots/${prefix}-intro.png` });
  await page.getByRole('button', { name: /Start the test/ }).click();
  await page.waitForTimeout(700);
} else if (fromPractice) {
  await page.goto(base + '#/practice');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `screenshots/${prefix}-practice.png` });
  const card = page.getByRole('button', { name: arg === 'refresh' ? /Daily refresh/ : /Weak spot/ });
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.waitForTimeout(1600);
  if (arg === 'weak') {
    await page.screenshot({ path: `screenshots/${prefix}-intro.png` });
    await page.getByRole('button', { name: /Start practice/ }).click();
    await page.waitForTimeout(700);
  }
} else await page.goto(base + (legendary ? '#/legendary/' + lessonId : lessonId === 'practice' ? '#/review' : lessonId.startsWith('story') ? '#/story/' + lessonId : '#/lesson/' + lessonId));
await page.waitForTimeout(800);
const shot = async (n) => {
  // SHOT_H=630 (iPhone Safari with its bars): report any content that doesn't fit, page or exercise body
  const over = await page.evaluate(() => {
    const d = document.scrollingElement.scrollHeight - innerHeight;
    const b = [...document.querySelectorAll('[class*=_body_], .scroll')].map((el) => el.scrollHeight - el.clientHeight).filter((x) => x > 1);
    return { d, b };
  });
  if (over.d > 0 || over.b.length) console.log(`OVERFLOW ${n}: page ${over.d}px, inner ${over.b.join(',')}px`);
  return page.screenshot({ path: `screenshots/${prefix}-${n}.png` });
};

if (legendary) {
  await page.waitForTimeout(1400);
  await shot('intro');
  await page.getByRole('button', { name: /Start/ }).click();
  await page.waitForTimeout(700);
}

const letsGo = page.getByRole('button', { name: "Let's go" });
if (await letsGo.isVisible().catch(() => false)) {
  await shot('tip');
  await letsGo.click();
  await page.waitForTimeout(400);
}

const seen = new Set();
let step = 0;
for (let guard = 0; guard < 60; guard++) {
  const ex = await page.evaluate(() => window.__ex ?? null);
  if (!ex && legendary && (await page.getByText('Halfway there!').isVisible().catch(() => false))) {
    await page.waitForTimeout(1200);
    await shot('checkpoint');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForTimeout(600);
    globalThis.__afterCheckpoint = true;
    continue;
  }
  if (!ex) break;
  await page.waitForTimeout(500);
  const variant = ex.kind + (ex.kind === 'number' && ex.price ? '-price' : '') + (ex.mood ? '-' + ex.mood : '') + (ex.audioOnly ? '-audio' : '') + (ex.review ? '-review' : '') + (/r$/.test(ex.key) ? '-retry' : '');
  const firstOfKind = !seen.has(variant);
  seen.add(variant);
  // --wrong=gap / --wrong=number answers every exercise of that kind wrong once (by kind instead of step number)
  const doWrong = wrongAt.has(step) || (/^[a-z]/.test(flags.wrong ?? '') && ex.kind.startsWith(flags.wrong) && !/r$/.test(ex.key));
  step++;

  if (flags.cantlisten !== undefined && (ex.kind === flags.cantlisten || (!flags.cantlisten && (ex.kind === 'listen' || ex.audioOnly))) && !globalThis.__skipped) {
    globalThis.__skipped = true;
    await shot('cantlisten');
    await page.getByRole('button', { name: "Can't listen now" }).click();
    await page.waitForTimeout(500);
    console.log('skipped listening at step', step);
    continue;
  }
  if (ex.kind === 'say') {
    if (firstOfKind) {
      await page.waitForTimeout(900);
      await shot(variant);
    }
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForTimeout(350);
    continue;
  }
  if (ex.kind === 'speak') {
    await page.waitForTimeout(700);
    await shot('speak-before');
    for (let attempt = 1; attempt <= 3; attempt++) {
      await page.locator('button[aria-label="Tap to speak"]').click();
      await page.waitForTimeout(1200);
      if (attempt === 1) await shot('speak-after-1');
      const again = page.getByRole('button', { name: 'Try again' }).last();
      if (!(await again.isVisible().catch(() => false))) break;
      await again.click();
      await page.waitForTimeout(500);
    }
    await shot('speak-final');
    // a refused microphone leaves the exercise open: skip it like a learner would
    const cont = page.getByRole('button', { name: /Continue|Got it/ });
    if (await cont.isVisible().catch(() => false)) await cont.click();
    else await page.getByRole('button', { name: "Can't speak now" }).click();
    await page.waitForTimeout(450);
    continue;
  }
  if (ex.kind === 'teach') {
    if (firstOfKind) await shot('teach');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForTimeout(350);
    continue;
  }
  if (ex.kind === 'match') {
    if (firstOfKind) await shot('match');
    for (const p of ex.pairs) {
      await page.getByRole('button', { name: p.sl, exact: true }).first().click();
      await page.getByRole('button', { name: p.en, exact: true }).first().click();
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(700);
  } else if (ex.kind === 'matchAudio') {
    // sound cards have no text: find them by their data-sound attribute; --wrong=matchAudio makes one wrong pair first
    if (firstOfKind) await shot('matchAudio');
    const card = (sl) => page.locator(`button[data-sound="${sl.replace(/"/g, '\\"')}"]`).first();
    if (doWrong && ex.pairs.length > 1) {
      await card(ex.pairs[0].sl).click();
      await page.getByRole('button', { name: ex.pairs[1].en, exact: true }).first().click();
      await page.waitForTimeout(120);
      await shot('matchAudio-wrong');
      await page.waitForTimeout(600);
    }
    for (const [i, p] of ex.pairs.entries()) {
      await card(p.sl).click();
      await page.waitForTimeout(250);
      if (firstOfKind && i === 0) await shot('matchAudio-selected');
      await page.getByRole('button', { name: p.en, exact: true }).first().click();
      await page.waitForTimeout(i === 0 ? 200 : 750);
      if (firstOfKind && i === 0) await shot('matchAudio-pair');
      if (firstOfKind && i === ex.pairs.length - 2) await shot('matchAudio-almost');
    }
    await page.waitForTimeout(700);
  } else if (ex.kind === 'judge') {
    if (firstOfKind) await shot(variant + '-empty');
    const yes = doWrong ? ex.answerId !== 'yes' : ex.answerId === 'yes';
    await page.locator('[class*=judgeBtn]').nth(yes ? 0 : 1).click();
    await page.waitForTimeout(250);
    if (firstOfKind) await shot(variant);
    await page.getByRole('button', { name: 'Check' }).click();
  } else if (ex.kind === 'spell') {
    if (firstOfKind) await shot(variant + '-empty');
    const used = new Set();
    const letters = doWrong ? ex.letters.slice(0, ex.accepted[0].length).map((l) => l.text) : [...ex.accepted[0]];
    for (const c of letters) {
      const l = ex.letters.find((x) => !used.has(x.id) && x.text === c);
      used.add(l.id);
      await page.locator('[class*="letterBank"] button', { hasText: new RegExp(`^${c}$`) }).first().click();
      await page.waitForTimeout(70);
    }
    await page.waitForTimeout(300);
    if (firstOfKind) await shot(variant);
    await page.getByRole('button', { name: 'Check' }).click();
  } else if (ex.kind === 'dialogue' && ex.mode === 'build') {
    await page.waitForFunction(() => document.querySelectorAll('[class*=bank] button').length > 0, null, { timeout: 30000 });
    await page.waitForTimeout(700);
    await shot(variant + '-build-empty');
    const used = new Set();
    for (const w of ex.accepted[0].replace(/[.,!?]/g, '').split(/\s+/)) {
      const t = ex.tiles.find((t) => !used.has(t.id) && t.text.toLowerCase() === w.toLowerCase());
      used.add(t.id);
      await page.locator('[class*="bank"] button', { hasText: new RegExp(`^${t.text}$`) }).first().click();
      await page.waitForTimeout(100);
    }
    await shot(variant + '-build');
    await page.getByRole('button', { name: 'Check' }).click();
  } else if (ex.kind === 'choice' || ex.kind === 'listen' || ex.kind === 'dialogue') {
    if (ex.kind === 'dialogue') await page.waitForFunction((n) => document.querySelectorAll('[class*=optList] button').length > 0, null, { timeout: 15000 }).then(() => page.waitForTimeout(900));
    const opts = ex.options;
    const target = doWrong ? opts.find((o) => o.id !== ex.answerId) : opts.find((o) => o.id === ex.answerId);
    await page.locator('button', { hasText: target.label }).last().click();
    if (firstOfKind) await shot(variant + (ex.layout ? '-' + ex.layout : ''));
    await page.getByRole('button', { name: 'Check' }).click();
  } else if (ex.kind === 'gap' || ex.kind === 'gap2') {
    // picks with the number keys and checks with Enter (tests the keyboard path)
    const i = ex.options.findIndex((o) => (doWrong ? o.id !== ex.answerId : o.id === ex.answerId));
    if (firstOfKind) await shot(variant + '-empty');
    await page.keyboard.press(String(i + 1));
    await page.waitForTimeout(450);
    if (firstOfKind) await shot(variant);
    await page.keyboard.press('Enter');
  } else if (ex.kind === 'tiles') {
    const words = doWrong ? [ex.tiles[0].text] : ex.accepted[0].replace(/[.,!?]/g, '').split(/\s+/);
    const used = new Set();
    for (const w of words) {
      const t = ex.tiles.find((t) => !used.has(t.id) && t.text.toLowerCase() === w.toLowerCase());
      if (!t) continue;
      used.add(t.id);
      try {
        await page.locator('[class*="bank"] button', { hasText: new RegExp(`^${t.text}$`) }).first().click({ timeout: 4000 });
      } catch (e) {
        await shot('FAIL');
        console.log('tile fail', t.text, JSON.stringify(ex.tiles), ex.key);
        throw e;
      }
      await page.waitForTimeout(120);
    }
    if (firstOfKind) await shot(variant);
    await page.getByRole('button', { name: 'Check' }).click();
  } else if (ex.kind === 'number') {
    // types it without accents (the footer should then say "watch the accents" where there are any)
    if (firstOfKind) await shot(variant + '-empty');
    const val = doWrong ? 'tri evre' : ex.accepted[0].normalize('NFD').replace(/[̀-ͯ]/g, '');
    await page.locator('textarea').fill(val);
    if (firstOfKind) await shot(variant);
    await page.getByRole('button', { name: 'Check' }).click();
  } else if (ex.kind === 'type') {
    const val = doWrong ? 'xyz' : ex.accepted[0].normalize('NFD').replace(/[̀-ͯ]/g, '');
    await page.locator('textarea').fill(val);
    if (firstOfKind) await shot(variant);
    await page.getByRole('button', { name: 'Check' }).click();
  }
  await page.waitForTimeout(600);
  if (firstOfKind || doWrong) await shot(`feedback-${variant}${doWrong ? '-wrong' : ''}`);
  if ((legendary || skip) && step === 1) await shot('run-bar');
  if (skip && doWrong) await shot(`run-hearts-${step}`);
  if (legendary && globalThis.__afterCheckpoint === true) {
    globalThis.__afterCheckpoint = 'shot';
    await shot('run-banked');
  }
  const cont = page.getByRole('button', { name: /Continue|Got it/ });
  await cont.click();
  await page.waitForTimeout(450);
}
await page.waitForTimeout(2600);
await shot(legendary ? (await page.getByText('So close!').isVisible().catch(() => false) ? 'fail' : 'pass') : skip ? (await page.getByText('Not this time!').isVisible().catch(() => false) ? 'fail' : 'pass') : 'results');
if (skip) {
  const s = await savedState();
  const recs = Object.entries(s.lessons);
  console.log('saved:', JSON.stringify({ xpTotal: s.xpTotal, hearts: s.hearts, skipped: recs.filter(([, r]) => r.skipped).map(([id]) => id), srsCards: Object.keys(s.srs ?? {}).length, claimedChests: s.claimedChests }));
}
if (legendary) {
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('slovingo-save-v1')).state);
  console.log('saved:', JSON.stringify({ xpTotal: s.xpTotal, legendaryCount: s.legendaryCount, record: s.lessons[lessonId] }));
}
// click through the post-lesson slides (league, streak, streak goal, quests, month, achievements)
for (let i = 1; i <= 8; i++) {
  const goal = page.getByRole('button', { name: /7 day streak/ });
  if (await goal.isVisible().catch(() => false)) {
    await goal.click();
    await page.waitForTimeout(300);
    await shot('after-' + i + '-goal');
  }
  const btn = page.getByRole('button', { name: /^(Continue|I can do it!)$/ });
  if (!(await btn.isVisible().catch(() => false))) break;
  await btn.click();
  await page.waitForTimeout(2000);
  if (await page.getByTestId('league-nudge').isVisible().catch(() => false)) await page.waitForTimeout(800);
  if (await page.evaluate(() => location.hash.startsWith('#/lesson') || location.hash.startsWith('#/legendary') || location.hash.startsWith('#/skip') || location.hash.startsWith('#/story') || location.hash.startsWith('#/review') || location.hash.startsWith('#/refresh') || location.hash.startsWith('#/weak'))) await shot('after-' + i);
  else break;
}
if (skip) {
  // back on the map: the skipped lessons show as done and the unlocked unit's first lesson is the current one
  if (await page.getByText('Not this time!').isVisible().catch(() => false)) await page.getByRole('button', { name: 'Back to the map' }).click();
  await page.waitForTimeout(1200);
  // (a chest from the daily goal can still be waiting on the results: the map is what we want to see)
  if (!(await page.evaluate(() => location.hash === '#/' || location.hash === ''))) await page.evaluate(() => (location.hash = '#/'));
  await page.waitForTimeout(1800);
  await shot('map-after');
  const jumpNext = page.getByRole('button', { name: /Jump here/ }).first();
  if (await jumpNext.count()) {
    await jumpNext.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelector('[class*=scroll]')?.scrollBy(0, -200));
    await page.waitForTimeout(600);
    await shot('map-after-next-jump');
  }
}
if (fromPractice) {
  // the bonus chest waits on the last results slide: open it, then go back to Practice and look at the card
  const open = page.getByRole('button', { name: /Open chest/ });
  if (await open.isVisible().catch(() => false)) {
    await shot('chest-button');
    await open.click();
    await page.waitForTimeout(2600);
    await shot('chest');
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await page.waitForTimeout(3000);
    await shot('chest-open');
    await page.getByRole('button', { name: 'Collect' }).click();
    await page.waitForTimeout(800);
  }
  const s = await savedState();
  console.log('saved:', JSON.stringify({ refreshDone: s.refreshDone, chests: s.chests, claimed: s.claimedChests.filter((c) => c.startsWith('refresh')), hearts: s.hearts, xpTotal: s.xpTotal }));
  await page.evaluate(() => (location.hash = '#/practice'));
  await page.waitForTimeout(1500);
  const card = page.getByRole('button', { name: /Daily refresh/ });
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await shot('practice-after');
}
console.log('steps', step, 'kinds', [...seen].join(','));
if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
await browser.close();
