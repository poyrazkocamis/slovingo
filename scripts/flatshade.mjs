// Flattens soft, airbrushed shading on a sprite into a few hard-edged tones (cel look).
// k-means palette per sprite, snap every pixel to it, then a 3x3 majority filter to clean speckles.
// Usage: node scripts/flatshade.mjs <k> <file.webp>...   (rewrites files in place; one shared palette for all files,
// so the poses and lip-sync frames of one character use exactly the same tones)
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const [kArg, ...files] = process.argv.slice(2);
const b64s = files.map((f) => fs.readFileSync(f).toString('base64'));
const b = await chromium.launch();
const p = await b.newPage();
const data = await p.evaluate(
  async ({ b64s, K }) => {
    const imgs = [];
    for (const b64 of b64s) {
      const img = new Image();
      img.src = 'data:image/webp;base64,' + b64;
      await img.decode();
      const c = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      imgs.push({ c, x, W: img.naturalWidth, H: img.naturalHeight, id: x.getImageData(0, 0, img.naturalWidth, img.naturalHeight) });
    }
    // sample opaque pixels from every file
    const samp = [];
    const step = 7 * imgs.length;
    for (const im of imgs) { const d = im.id.data; for (let i = 0; i < im.W * im.H; i += step) if (d[i * 4 + 3] > 200) samp.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); }
    // k-means++ init
    const cent = [samp[Math.floor(samp.length / 2)].slice()];
    const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 + 0.0001;
    while (cent.length < K) {
      let best = null, bd = -1;
      for (let i = 0; i < samp.length; i += 3) {
        let m = Infinity;
        for (const ce of cent) m = Math.min(m, dist(samp[i], ce));
        if (m > bd) { bd = m; best = samp[i]; }
      }
      cent.push(best.slice());
    }
    for (let it = 0; it < 12; it++) {
      const acc = cent.map(() => [0, 0, 0, 0]);
      for (const s of samp) {
        let bi = 0, bd = Infinity;
        for (let j = 0; j < K; j++) { const dd = dist(s, cent[j]); if (dd < bd) { bd = dd; bi = j; } }
        const a = acc[bi]; a[0] += s[0]; a[1] += s[1]; a[2] += s[2]; a[3]++;
      }
      acc.forEach((a, j) => { if (a[3]) cent[j] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
    }
    const results = [];
    for (const im of imgs) {
    const { c, x, W, H, id } = im;
    const d = id.data;
    const N = W * H;
    // assign
    const lab = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (d[i * 4 + 3] === 0) { lab[i] = 255; continue; }
      const s = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
      let bi = 0, bd = Infinity;
      for (let j = 0; j < K; j++) { const dd = dist(s, cent[j]); if (dd < bd) { bd = dd; bi = j; } }
      lab[i] = bi;
    }
    // 3x3 majority filter (2 passes) to remove dithering speckles along tone borders
    for (let pass = 0; pass < 2; pass++) {
      const src = lab.slice();
      const cnt = new Uint8Array(K);
      for (let y = 1; y < H - 1; y++)
        for (let x2 = 1; x2 < W - 1; x2++) {
          const i = y * W + x2;
          if (src[i] === 255) continue;
          cnt.fill(0);
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const v = src[i + dy * W + dx]; if (v !== 255) cnt[v]++; }
          let bi = src[i], bc = 0;
          for (let j = 0; j < K; j++) if (cnt[j] > bc) { bc = cnt[j]; bi = j; }
          if (bc >= 5) lab[i] = bi;
        }
    }
    for (let i = 0; i < N; i++) {
      if (lab[i] === 255) continue;
      const ce = cent[lab[i]];
      d[i * 4] = ce[0]; d[i * 4 + 1] = ce[1]; d[i * 4 + 2] = ce[2];
    }
    x.putImageData(id, 0, 0);
    const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.92 });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    results.push(btoa(bin));
    }
    return results;
  },
  { b64s, K: Number(kArg) },
);
await b.close();
files.forEach((f, i) => fs.writeFileSync(f, Buffer.from(data[i], 'base64')));
console.log('flattened', files.length, 'files');
