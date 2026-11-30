// Cuts character poses out of an AI-generated sheet (white background) into aligned transparent WebP sprites.
// Usage:
//   node scripts/cutout.mjs <sheet.jpg> <outDir> --names=idle,happy,... [--height=560] [--holes=0.015]
// Poses are found as connected shapes (left→right, top→bottom); small detached bits (sparkles, sweat drops,
// hair strands) join the nearest pose. Large enclosed white gaps (between arm and body) are made transparent;
// small ones (eye whites) are kept. All poses share ONE scale and sit bottom-centre on equal-size canvases,
// so swapping states never makes the character jump or resize.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const [input, outDir] = process.argv.slice(2);
const flags = Object.fromEntries(
  process.argv
    .slice(4)
    .filter((a) => a.startsWith('--'))
    .map((a) => {
      const [k, ...v] = a.slice(2).split('=');
      return [k, v.join('=')];
    }),
);
if (!input || !outDir || !flags.names) {
  console.error('usage: node scripts/cutout.mjs <sheet> <outDir> --names=a,b,c [--height=560] [--holes=0.015]');
  process.exit(1);
}
const names = flags.names.split(',');
const targetH = Number(flags.height ?? 560);
const holeFrac = Number(flags.holes ?? 0.015);
const rows = Number(flags.rows ?? 3);

const b64 = fs.readFileSync(input).toString('base64');
const browser = await chromium.launch();
const page = await browser.newPage();
const out = await page.evaluate(
  async ({ b64, count, targetH, holeFrac, rows }) => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + b64;
    await img.decode();
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    const cv = new OffscreenCanvas(W, H);
    const cx = cv.getContext('2d');
    cx.drawImage(img, 0, 0);
    const src = cx.getImageData(0, 0, W, H);
    const d = src.data;
    const N = W * H;
    const white = new Uint8Array(N);
    for (let p = 0; p < N; p++) white[p] = d[p * 4] >= 243 && d[p * 4 + 1] >= 243 && d[p * 4 + 2] >= 243 ? 1 : 0;

    // label: 0 = unvisited, -1 = background, k>0 = foreground component / white hole id
    const lab = new Int32Array(N);
    const fill = (seed, id, match) => {
      const st = [seed];
      lab[seed] = id;
      let area = 0;
      let minX = W, maxX = 0, minY = H, maxY = 0;
      while (st.length) {
        const p = st.pop();
        area++;
        const x = p % W;
        const y = (p - x) / W;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (x > 0 && !lab[p - 1] && match(p - 1)) (lab[p - 1] = id), st.push(p - 1);
        if (x < W - 1 && !lab[p + 1] && match(p + 1)) (lab[p + 1] = id), st.push(p + 1);
        if (y > 0 && !lab[p - W] && match(p - W)) (lab[p - W] = id), st.push(p - W);
        if (y < H - 1 && !lab[p + W] && match(p + W)) (lab[p + W] = id), st.push(p + W);
      }
      return { area, minX, maxX, minY, maxY };
    };
    // 1) background = white connected to the image border
    const isW = (p) => white[p] === 1;
    for (let x = 0; x < W; x++) {
      if (!lab[x] && isW(x)) fill(x, -1, isW);
      const q = (H - 1) * W + x;
      if (!lab[q] && isW(q)) fill(q, -1, isW);
    }
    for (let y = 0; y < H; y++) {
      const a = y * W;
      const b = y * W + W - 1;
      if (!lab[a] && isW(a)) fill(a, -1, isW);
      if (!lab[b] && isW(b)) fill(b, -1, isW);
    }
    // 2) foreground components (non-white, plus enclosed white which we sort out next)
    const comps = [];
    const isFg = (p) => white[p] === 0;
    for (let p = 0; p < N; p++) if (!lab[p] && isFg(p)) comps.push({ id: comps.length + 1, ...fill(p, comps.length + 1, isFg) });
    // 3) enclosed white regions: keep small ones (eye whites), drop big ones (gaps between limbs)
    const HOLE0 = 1_000_000;
    const holes = [];
    for (let p = 0; p < N; p++) if (!lab[p] && isW(p)) holes.push({ id: HOLE0 + holes.length, ...fill(p, HOLE0 + holes.length, isW) });

    // 4) poses = the biggest components (ignoring small bits); if touching characters merged into one
    //    component, split the widest one at its thinnest column until we have `count` poses.
    const sorted = [...comps].sort((a, b) => b.area - a.area);
    const bigIds = new Set();
    let poses = sorted
      .filter((c) => c.area >= sorted[0].area * 0.12)
      .slice(0, count)
      .map((c) => {
        bigIds.add(c.id);
        return { id: c.id, clipL: 0, clipR: W, minX: c.minX, maxX: c.maxX, minY: c.minY, maxY: c.maxY };
      });
    const bboxOf = (pz) => {
      let minX = W, maxX = 0, minY = H, maxY = 0;
      for (let y = pz.minY; y <= pz.maxY; y++)
        for (let x = Math.max(pz.minX, pz.clipL); x <= Math.min(pz.maxX, pz.clipR - 1); x++)
          if (lab[y * W + x] === pz.id) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
      return { ...pz, minX, maxX, minY, maxY };
    };
    while (poses.length < count) {
      let wi = 0;
      poses.forEach((pz, i) => pz.maxX - pz.minX > poses[wi].maxX - poses[wi].minX && (wi = i));
      const pz = poses[wi];
      const w = pz.maxX - pz.minX;
      let best = -1;
      let bestN = Infinity;
      for (let x = Math.round(pz.minX + w * 0.3); x <= pz.maxX - w * 0.3; x++) {
        let n = 0;
        for (let y = pz.minY; y <= pz.maxY; y++) if (lab[y * W + x] === pz.id) n++;
        if (n < bestN) {
          bestN = n;
          best = x;
        }
      }
      if (best < 0) break;
      poses.splice(wi, 1, bboxOf({ ...pz, clipR: best }), bboxOf({ ...pz, clipL: best }));
    }
    const rowH = H / rows;
    poses.sort((a, b) => Math.floor((a.minY + a.maxY) / 2 / rowH) - Math.floor((b.minY + b.maxY) / 2 / rowH) || a.minX - b.minX);
    const big = poses;
    const owner = new Map();
    const dist = (a, b) => {
      const dx = Math.max(0, a.minX - b.maxX, b.minX - a.maxX);
      const dy = Math.max(0, a.minY - b.maxY, b.minY - a.maxY);
      return Math.hypot(dx, dy);
    };
    const boxes = big.map((c) => ({ ...c }));
    for (const c of comps) {
      if (bigIds.has(c.id)) continue;
      if (c.area < 30) {
        // JPEG specks: keep if inside a pose (noise in light fur), drop if floating in empty space
        const mx = (c.minX + c.maxX) / 2;
        const my = (c.minY + c.maxY) / 2;
        const inside = big.findIndex((b) => mx >= b.minX && mx <= b.maxX && my >= b.minY && my <= b.maxY);
        owner.set(c.id, inside);
        continue;
      }
      let bi = 0;
      for (let i = 1; i < big.length; i++) if (dist(c, big[i]) < dist(c, big[bi])) bi = i;
      if (dist(c, big[bi]) > Math.max(W, H) * 0.08) {
        owner.set(c.id, -1);
        continue;
      }
      owner.set(c.id, bi);
      const b = boxes[bi];
      b.minX = Math.min(b.minX, c.minX);
      b.maxX = Math.max(b.maxX, c.maxX);
      b.minY = Math.min(b.minY, c.minY);
      b.maxY = Math.max(b.maxY, c.maxY);
    }
    for (const h of holes) {
      let bi = 0;
      for (let i = 1; i < big.length; i++) if (dist(h, boxes[i]) < dist(h, boxes[bi])) bi = i;
      const b = boxes[bi];
      const boxArea = (b.maxX - b.minX + 1) * (b.maxY - b.minY + 1);
      owner.set(h.id, h.area > boxArea * holeFrac ? -1 : bi);
    }

    // 5) per pose: alpha from ownership, soft edge on light pixels next to transparency
    const maxH = Math.max(...boxes.map((b) => b.maxY - b.minY + 1));
    const maxW = Math.max(...boxes.map((b) => b.maxX - b.minX + 1));
    const s = targetH / maxH;
    const outW = Math.ceil(maxW * s) + 8;
    const outH = targetH + 8;
    const files = [];
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const w = b.maxX - b.minX + 1;
      const h = b.maxY - b.minY + 1;
      const tile = new ImageData(w, h);
      const t = tile.data;
      const pz = big[i];
      const mine = (p) => {
        const L = lab[p];
        if (L <= 0) return false;
        if (bigIds.has(L)) {
          if (L !== pz.id) return false;
          const x = p % W;
          return x >= pz.clipL && x < pz.clipR;
        }
        return owner.get(L) === i;
      };
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const p = (b.minY + y) * W + (b.minX + x);
          const o = (y * w + x) * 4;
          if (!mine(p)) continue;
          t[o] = d[p * 4];
          t[o + 1] = d[p * 4 + 1];
          t[o + 2] = d[p * 4 + 2];
          let a = 255;
          const gx = b.minX + x;
          const gy = b.minY + y;
          const edge = (gx > 0 && !mine(p - 1)) || (gx < W - 1 && !mine(p + 1)) || (gy > 0 && !mine(p - W)) || (gy < H - 1 && !mine(p + W));
          if (edge) {
            const lum = (d[p * 4] + d[p * 4 + 1] + d[p * 4 + 2]) / 3;
            if (lum > 225) a = Math.round(255 * Math.min(1, (255 - lum) / 30 + 0.35));
          }
          t[o + 3] = a;
        }
      const tc = new OffscreenCanvas(w, h);
      tc.getContext('2d').putImageData(tile, 0, 0);
      const oc = new OffscreenCanvas(outW, outH);
      const o = oc.getContext('2d');
      o.imageSmoothingQuality = 'high';
      o.drawImage(tc, 0, 0, w, h, Math.round((outW - w * s) / 2), Math.round(outH - 4 - h * s), w * s, h * s);
      const blob = await oc.convertToBlob({ type: 'image/webp', quality: 0.9 });
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (let k = 0; k < buf.length; k += 0x8000) bin += String.fromCharCode(...buf.subarray(k, k + 0x8000));
      files.push(btoa(bin));
    }
    return { files, outW, outH, found: big.length };
  },
  { b64, count: names.length, targetH, holeFrac, rows },
);
await browser.close();

if (out.found !== names.length) console.warn(`warning: found ${out.found} poses, expected ${names.length}`);
fs.mkdirSync(outDir, { recursive: true });
names.forEach((n, i) => {
  if (!out.files[i]) return;
  const p = path.join(outDir, `${n}.webp`);
  fs.writeFileSync(p, Buffer.from(out.files[i], 'base64'));
  console.log(`wrote ${p} (${out.outW}x${out.outH}, ${Math.round(fs.statSync(p).size / 1024)} kB)`);
});
