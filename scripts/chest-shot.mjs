// Screenshots the chest-opening sequence via the dev page preview buttons. Usage: node scripts/chest-shot.mjs [wood|gold]
import { chromium } from '@playwright/test';
const tier = process.argv[2] ?? 'gold';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 375, height: Number(process.env.SHOT_H ?? 812) }, deviceScaleFactor: 2 });
await p.goto('http://localhost:5173/#/dev');
await p.waitForTimeout(800);
await p.getByRole('button', { name: tier === 'gold' ? 'Gold chest' : 'Wood chest' }).click();
await p.waitForTimeout(700);
await p.screenshot({ path: 'screenshots/zz-chest1.png' });
await p.getByRole('button', { name: 'Open', exact: true }).click();
await p.waitForTimeout(500);
await p.screenshot({ path: 'screenshots/zz-chest2.png' });
await p.waitForTimeout(1400);
await p.screenshot({ path: 'screenshots/zz-chest3.png' });
await b.close();
