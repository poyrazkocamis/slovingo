import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [inp, out] = process.argv.slice(2);
const u = 'data:image/webp;base64,' + fs.readFileSync(inp).toString('base64');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 552, height: 568 }, deviceScaleFactor: 1.5 });
let lines = '';
for (let v = 0; v <= 560; v += 40) lines += `<line x1="${v}" y1="0" x2="${v}" y2="568" stroke="${v % 80 ? '#f0a' : '#08f'}" stroke-width="0.6"/><text x="${v + 2}" y="10" font-size="9" fill="#08f">${v}</text><line x1="0" y1="${v}" x2="552" y2="${v}" stroke="${v % 80 ? '#f0a' : '#08f'}" stroke-width="0.6"/><text x="2" y="${v - 2}" font-size="9" fill="#08f">${v}</text>`;
await p.setContent(`<body style="margin:0;background:#9ab"><div style="position:relative;width:552px;height:568px"><img src="${u}" style="position:absolute;inset:0;width:552px;height:568px"><svg style="position:absolute;inset:0" width="552" height="568">${lines}</svg></div></body>`);
await p.waitForTimeout(300); await p.screenshot({ path: out }); await b.close();
