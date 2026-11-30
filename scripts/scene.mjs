// Crops a wide illustration to the map banner shape (375:190) and saves a 3x WebP.
// Usage: node scripts/scene.mjs <in.jpg> <out.webp> [--focus=0.5]   (focus = vertical crop centre, 0 top .. 1 bottom)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [input, out] = process.argv.slice(2);
const focus = Number((process.argv.find((a) => a.startsWith('--focus=')) ?? '--focus=0.5').split('=')[1]);
const b64 = fs.readFileSync(input).toString('base64');
const b = await chromium.launch();
const p = await b.newPage();
const data = await p.evaluate(
  async ({ b64, focus }) => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + b64;
    await img.decode();
    const W = img.naturalWidth, H = img.naturalHeight;
    const ratio = 375 / 190;
    let cw = W, ch = Math.round(W / ratio);
    if (ch > H) { ch = H; cw = Math.round(H * ratio); }
    const sx = Math.round((W - cw) / 2);
    const sy = Math.round(Math.min(H - ch, Math.max(0, focus * H - ch / 2)));
    const oc = new OffscreenCanvas(1125, 570);
    const o = oc.getContext('2d');
    o.imageSmoothingQuality = 'high';
    o.drawImage(img, sx, sy, cw, ch, 0, 0, 1125, 570);
    const blob = await oc.convertToBlob({ type: 'image/webp', quality: 0.86 });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(bin);
  },
  { b64, focus },
);
await b.close();
fs.mkdirSync(out.replace(/[\/][^\/]*$/, ''), { recursive: true });
fs.writeFileSync(out, Buffer.from(data, 'base64'));
console.log(`wrote ${out} (${Math.round(fs.statSync(out).size / 1024)} kB)`);
