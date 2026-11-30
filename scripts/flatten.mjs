// Puts a transparent sprite on a white square canvas and saves a JPG (for uploading to an image model).
// Usage: node scripts/flatten.mjs <in.webp> <out.jpg> [size=1024]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [input, out, size = '1024'] = process.argv.slice(2);
const b64 = fs.readFileSync(input).toString('base64');
const b = await chromium.launch();
const p = await b.newPage();
const data = await p.evaluate(async ({ b64, size }) => {
  const img = new Image();
  img.src = 'data:image/webp;base64,' + b64;
  await img.decode();
  const S = Number(size);
  const c = new OffscreenCanvas(S, S);
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, S, S);
  const k = Math.min((S * 0.86) / img.naturalWidth, (S * 0.86) / img.naturalHeight);
  x.drawImage(img, (S - img.naturalWidth * k) / 2, (S - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.95 });
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}, { b64, size });
await b.close();
fs.writeFileSync(out, Buffer.from(data, 'base64'));
console.log('wrote', out);
