// Pre-computes mouth-openness tracks for every voice clip (needs `npm run dev`).
// For each public/audio/*.mp3: decode in a headless browser, RMS per 40 ms frame, normalise per clip,
// quantise to 0 (closed) / 1 (half) / 2 (open). Writes src/content/lipsync.json { file: "0012210..." }.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const files = fs.readdirSync('public/audio').filter((f) => f.endsWith('.mp3'));
const b = await chromium.launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' }));
const p = await b.newPage();
await p.goto('http://localhost:5173/');
const out = await p.evaluate(async (files) => {
  const ctx = new OfflineAudioContext(1, 44100, 44100);
  const res = {};
  for (const f of files) {
    const buf = await (await fetch('/audio/' + f)).arrayBuffer();
    const audio = await ctx.decodeAudioData(buf);
    const data = audio.getChannelData(0);
    const step = Math.round(audio.sampleRate * 0.04);
    const rms = [];
    for (let i = 0; i < data.length; i += step) {
      let s = 0;
      const end = Math.min(data.length, i + step);
      for (let j = i; j < end; j++) s += data[j] * data[j];
      rms.push(Math.sqrt(s / Math.max(1, end - i)));
    }
    const sorted = [...rms].sort((a, b) => a - b);
    const peak = sorted[Math.floor(sorted.length * 0.95)] || 1e-6;
    let track = rms.map((v) => (v / peak < 0.12 ? 0 : v / peak < 0.5 ? 1 : 2));
    // smooth single-frame blips so the mouth doesn't flicker
    track = track.map((v, i) => (i > 0 && i < track.length - 1 && track[i - 1] === track[i + 1] ? track[i - 1] : v));
    res[f] = track.join('');
  }
  return res;
}, files);
await b.close();
fs.writeFileSync('src/content/lipsync.json', JSON.stringify(out));
const total = Object.values(out).reduce((n, t) => n + t.length, 0);
console.log(`lipsync: ${files.length} clips, ${total} frames, ${Math.round(fs.statSync('src/content/lipsync.json').size / 1024)} kB`);
