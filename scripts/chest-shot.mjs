// Screenshots the chest-opening sequence via the dev page preview buttons.
// Usage: node scripts/chest-shot.mjs [wood|silver|gold]   (SHOT_H=630 for the short viewport)
import { chromium } from '@playwright/test';
const tier = process.argv[2] ?? 'gold';
const label = { wood: 'Wood chest', silver: 'Silver chest', gold: 'Gold chest' }[tier];
const h = Number(process.env.SHOT_H ?? 812);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 375, height: h }, deviceScaleFactor: 2 });
await p.goto('http://localhost:5173/#/dev');
await p.waitForTimeout(800);
await p.getByRole('button', { name: label, exact: true }).click();
const shot = (n) => p.screenshot({ path: `screenshots/chest-${tier}${h === 812 ? '' : '-' + h}-${n}.png` });
await p.waitForTimeout(700);
await shot('1-closed');
await p.getByRole('button', { name: 'Open', exact: true }).click();
await p.waitForTimeout(450);
await shot('2-shaking');
await p.waitForTimeout(1900);
await shot('3-open');
await p.getByRole('button', { name: 'Collect' }).click();
await b.close();
