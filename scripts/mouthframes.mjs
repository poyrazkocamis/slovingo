// Builds jitter-free lip-sync frames from a 3-frame sheet (closed / half / open mouth).
// Usage: node scripts/mouthframes.mjs <sheet.jpg> <who> [--holes=1]
// 1. cuts the three poses out aligned (cutout.mjs), 2. finds where they differ (the mouth),
// 3. writes src/assets/characters/<who>/talk0..2.webp = closed frame + only the mouth region of each frame,
//    so nothing but the mouth can wobble between frames.
import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [sheet, who] = process.argv.slice(2);
const holes = (process.argv.find((a) => a.startsWith('--holes=')) ?? '--holes=1').split('=')[1];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mouth-'));
execFileSync('node', ['scripts/cutout.mjs', sheet, tmp, '--rows=1', '--height=560', `--holes=${holes}`, '--names=f0,f1,f2'], { stdio: 'inherit' });
const frames = ['f0', 'f1', 'f2'].map((n) => fs.readFileSync(path.join(tmp, `${n}.webp`)).toString('base64'));

const b = await chromium.launch();
const p = await b.newPage();
const res = await p.evaluate(async (frames) => {
  const load = async (b64) => {
    const img = new Image();
    img.src = 'data:image/webp;base64,' + b64;
    await img.decode();
    return img;
  };
  const raw = await Promise.all(frames.map(load));
  const W = raw[0].naturalWidth, H = raw[0].naturalHeight;
  const dataOf = (im, dx = 0, dy = 0) => {
    const c = new OffscreenCanvas(W, H);
    const x = c.getContext('2d');
    x.drawImage(im, dx, dy);
    return { c, d: x.getImageData(0, 0, W, H).data };
  };
  // Register frames 1/2 onto frame 0: find the shift that best overlaps the silhouettes (small arm
  // differences change the cut-out bounding box, so bbox anchoring alone isn't enough).
  const base = dataOf(raw[0]).d;
  const score = (d) => {
    let s = 0;
    for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) {
      const o = (y * W + x) * 4;
      s += Math.abs(base[o + 3] - d[o + 3]) + (Math.abs(base[o] - d[o]) + Math.abs(base[o + 2] - d[o + 2])) * (base[o + 3] > 128 && d[o + 3] > 128 ? 0.5 : 0);
    }
    return s;
  };
  const shifts = [[0, 0]];
  for (const k of [1, 2]) {
    let best = [0, 0], bestS = Infinity;
    for (let dy = -30; dy <= 30; dy += 3) for (let dx = -30; dx <= 30; dx += 3) {
      const s = score(dataOf(raw[k], dx, dy).d);
      if (s < bestS) (bestS = s), (best = [dx, dy]);
    }
    const [bx, by] = best;
    for (let dy = by - 2; dy <= by + 2; dy++) for (let dx = bx - 2; dx <= bx + 2; dx++) {
      const s = score(dataOf(raw[k], dx, dy).d);
      if (s < bestS) (bestS = s), (best = [dx, dy]);
    }
    shifts.push(best);
  }
  const imgs = raw.map((im, k) => dataOf(im, shifts[k][0], shifts[k][1]).c);
  const px = imgs.map((c) => c.getContext('2d').getImageData(0, 0, W, H).data);
  // where do frames 1/2 differ from frame 0?
  const diff = new Uint8Array(W * H);
  for (const k of [1, 2])
    for (let i = 0; i < W * H; i++) {
      const a = px[0], c = px[k], o = i * 4;
      const d = Math.abs(a[o] - c[o]) + Math.abs(a[o + 1] - c[o + 1]) + Math.abs(a[o + 2] - c[o + 2]) + Math.abs(a[o + 3] - c[o + 3]);
      if (d > 90) diff[i] = 1;
    }
  // 8×8 blocks that are mostly different; the mouth is the largest connected cluster of them
  // (thin edge noise around the silhouette never fills a block).
  const B = 8, bw = Math.ceil(W / B), bh = Math.ceil(H / B);
  const hot = new Uint8Array(bw * bh);
  for (let by = 0; by < bh; by++)
    for (let bx = 0; bx < bw; bx++) {
      let n = 0, t = 0;
      for (let y = by * B; y < Math.min(H, by * B + B); y++) for (let x = bx * B; x < Math.min(W, bx * B + B); x++) (t++, (n += diff[y * W + x]));
      if (n / t > 0.35) hot[by * bw + bx] = 1;
    }
  const seen = new Uint8Array(bw * bh);
  let bestC = null;
  for (let i = 0; i < bw * bh; i++) {
    if (!hot[i] || seen[i]) continue;
    const st = [i];
    seen[i] = 1;
    const c = { n: 0, x0: bw, x1: 0, y0: bh, y1: 0 };
    while (st.length) {
      const j = st.pop();
      const x = j % bw, y = (j - x) / bw;
      c.n++;
      c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y);
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1], [x + 1, y + 1], [x - 1, y - 1], [x + 1, y - 1], [x - 1, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
        const k = ny * bw + nx;
        if (hot[k] && !seen[k]) (seen[k] = 1), st.push(k);
      }
    }
    if (!bestC || c.n > bestC.n) bestC = c;
  }
  if (!bestC) return { error: 'frames are identical' };
  const pad = 8;
  const bx0 = Math.max(0, bestC.x0 * B - pad), by0 = Math.max(0, bestC.y0 * B - pad);
  const box = { x: bx0, y: by0, w: Math.min(W, (bestC.x1 + 1) * B + pad) - bx0, h: Math.min(H, (bestC.y1 + 1) * B + pad) - by0 };
  const frac = (box.w * box.h) / (W * H);
  const out = [];
  for (let k = 0; k < 3; k++) {
    const c = new OffscreenCanvas(W, H);
    const x = c.getContext('2d');
    x.drawImage(imgs[0], 0, 0);
    if (k > 0) {
      // feathered mask around the mouth box
      const m = new OffscreenCanvas(W, H);
      const mx = m.getContext('2d');
      mx.filter = 'blur(4px)';
      mx.fillStyle = '#000';
      mx.beginPath();
      mx.ellipse(box.x + box.w / 2, box.y + box.h / 2, box.w / 2 + 4, box.h / 2 + 4, 0, 0, Math.PI * 2);
      mx.fill();
      const patch = new OffscreenCanvas(W, H);
      const pxx = patch.getContext('2d');
      pxx.drawImage(imgs[k], 0, 0);
      pxx.globalCompositeOperation = 'destination-in';
      pxx.drawImage(m, 0, 0);
      // clear the base under the mouth first so the open mouth isn't drawn over the closed one's edges
      x.save();
      x.globalCompositeOperation = 'destination-out';
      x.drawImage(m, 0, 0);
      x.restore();
      x.drawImage(imgs[0], 0, 0); // restore fur everywhere (open-mouth patch sits on top)
      x.drawImage(patch, 0, 0);
    }
    const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.9 });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    out.push(btoa(bin));
  }
  return { out, box, frac };
}, frames);
await b.close();
if (res.error) {
  console.error(res.error);
  process.exit(1);
}
const dir = `src/assets/characters/${who}`;
res.out.forEach((b64, i) => fs.writeFileSync(`${dir}/talk${i}.webp`, Buffer.from(b64, 'base64')));
console.log(`${who}: mouth box ${JSON.stringify(res.box)} (${(res.frac * 100).toFixed(1)}% of frame)${res.frac > 0.12 ? '  ⚠ large: frames may not be aligned' : ''}`);
