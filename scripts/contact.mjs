// Contact sheet of sprites on a coloured background, to check cutout quality.
// Usage: node scripts/contact.mjs <dir> <out.png> [bg=#2a9d8f]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
const [dir, out, bg = '#19b3b1'] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.webp'));
const imgs = files.map((f) => `<figure><img src="data:image/webp;base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}"><figcaption>${f}</figcaption></figure>`).join('');
const html = `<body style="margin:0;background:${bg};display:flex;flex-wrap:wrap;gap:8px;padding:8px;font:14px sans-serif;color:#fff">${imgs.replace(/<img /g, '<img style="height:260px;display:block;background:repeating-conic-gradient(#0000 0 25%,#0001 0 50%) 0/20px 20px" ')}</body>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 600 } });
await p.setContent(html);
await p.screenshot({ path: out, fullPage: true });
await b.close();
