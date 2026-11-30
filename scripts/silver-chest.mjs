// Makes the silver chest sprites from the gold ones: every warm (gold / orange / brown) pixel is re-toned to a cool
// steel grey with its lightness kept, so the outline, shading and highlights stay exactly where they were.
// The blue gems are left alone. Usage: node scripts/silver-chest.mjs   (writes src/assets/chests/silver-*.webp)
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const b = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const p = await b.newPage();
for (const state of ['closed', 'open']) {
  const b64 = fs.readFileSync(`src/assets/chests/gold-${state}.webp`).toString('base64');
  const out = await p.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/webp;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    const px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue;
      const r = px[i] / 255, g = px[i + 1] / 255, bl = px[i + 2] / 255;
      const max = Math.max(r, g, bl), min = Math.min(r, g, bl);
      const l = (max + min) / 2;
      if (max === min) continue;
      let h;
      if (max === r) h = ((g - bl) / (max - min)) % 6;
      else if (max === g) h = (bl - r) / (max - min) + 2;
      else h = (r - g) / (max - min) + 4;
      h *= 60;
      if (h < 0) h += 360;
      if (h > 70 && h < 330) continue; // gems, white glints stay
      // warm → steel: lift the mids a little so silver reads bright, tint slightly blue
      const L = Math.min(0.97, l < 0.3 ? l * 1.05 : 0.315 + (l - 0.3) * 1.35);
      const tone = (v) => Math.round(Math.max(0, Math.min(255, v * 255)));
      px[i] = tone(L * 0.93);
      px[i + 1] = tone(L * 0.97);
      px[i + 2] = tone(Math.min(1, L * 1.04 + 0.02));
    }
    x.putImageData(d, 0, 0);
    return c.toDataURL('image/webp', 0.92).split(',')[1];
  }, b64);
  fs.writeFileSync(`src/assets/chests/silver-${state}.webp`, Buffer.from(out, 'base64'));
  console.log('wrote silver-' + state);
}
await b.close();
