// Plays a story and samples which mouth frame is visible while a cast member speaks.
// Usage: node scripts/lipsync-check.mjs [story-nika]
import { chromium } from '@playwright/test';
const story = process.argv[2] ?? 'story-nika';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
await p.addInitScript(() => localStorage.setItem('slovingo-save-v1', JSON.stringify({ state: { onboarded: true }, version: 0 })));
await p.goto('http://localhost:5173/#/story/' + story);
await p.waitForTimeout(400);
await p.mouse.click(10, 10); // user gesture to unlock audio
const seen = {};
for (let i = 0; i < 60; i++) {
  await p.waitForTimeout(70);
  const f = await p.evaluate(() => {
    const imgs = [...document.querySelectorAll('[role=img] img')].filter((im) => getComputedStyle(im).opacity === '1');
    return imgs.map((im) => (im.src.match(/\/(talk\d|idle|talking|happy|sad)[^/]*\.webp/) ?? [])[1]).filter(Boolean).join(',');
  });
  seen[f] = (seen[f] ?? 0) + 1;
  if (i === 20) await p.screenshot({ path: 'screenshots/zz-lipsync.png' });
}
console.log(JSON.stringify(seen));
await b.close();
