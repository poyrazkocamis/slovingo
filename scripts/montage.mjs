// Usage: node scripts/montage.mjs <out.png> <a.png> <b.png> ...  (side by side, 375 wide each; height follows the shots)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [out, ...ins] = process.argv.slice(2);
const H = Number(process.env.SHOT_H ?? 812);
const imgs = ins.map((f) => `<img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}" style="width:375px;height:${H}px;object-fit:cover;object-position:top;border-right:4px solid #333">`).join('');
const b = await chromium.launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' })); const p = await b.newPage({ viewport: { width: 379 * ins.length, height: H } });
await p.setContent(`<body style="margin:0;display:flex">${imgs}</body>`); await p.waitForTimeout(300);
await p.screenshot({ path: out }); await b.close();
