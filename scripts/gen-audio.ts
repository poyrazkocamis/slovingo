// Pre-renders every Slovenian string in the course to MP3 with Microsoft's neural sl-SI voices
// (via node-edge-tts: needs internet once, at authoring time). Output ships with the app, so
// playback is offline and identical on every device.
//
//   node scripts/gen-audio.ts            # render missing clips only (incremental)
//   node scripts/gen-audio.ts --force    # re-render everything
//
// Writes public/audio/<hash>.mp3 and src/content/audio.json (key → file).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EdgeTTS } from 'node-edge-tts';
import { VOCAB } from '../src/content/vocab.ts';
import { SENTENCES } from '../src/content/sentences.ts';
import { TIPS } from '../src/content/tips.ts';
import { UNITS } from '../src/content/units.ts';
import { STORIES, storyLines } from '../src/content/stories.ts';
import { PODCASTS, podcastParts, radioExtraParts } from '../src/content/podcasts.ts';
import { CALLS, CONFUSED, callLines } from '../src/content/calls.ts';
import { ADVENTURES, adventureLines } from '../src/content/adventures.ts';
import { audioKey, PRONUNCIATION_FIXES, VOICES, type VoiceId } from '../src/lib/voices.ts';
import { tokenize } from '../src/lib/tokenize.ts';
import { allPricePhrases } from '../src/content/numbers.ts';
import { SECTIONS } from '../src/content/sections.ts';

// Azure key/region come from .env.local (git-ignored): AZURE_SPEECH_KEY=..., AZURE_SPEECH_REGION=westeurope
if (fs.existsSync('.env.local')) process.loadEnvFile('.env.local');
const AZURE_KEY = process.env.AZURE_SPEECH_KEY;
const AZURE_REGION = process.env.AZURE_SPEECH_REGION ?? 'westeurope';
console.log(AZURE_KEY ? `voice: Azure Speech (${AZURE_REGION})` : 'voice: Edge read-aloud (unofficial; set AZURE_SPEECH_KEY in .env.local before publishing)');

const OUT_DIR = 'public/audio';
const MANIFEST = 'src/content/audio.json';
const force = process.argv.includes('--force');

const jobs = new Map<string, { voice: VoiceId; text: string }>();
const add = (voice: VoiceId, text: string | undefined) => {
  if (!text?.trim()) return;
  const key = audioKey(voice, text);
  if (!jobs.has(key)) jobs.set(key, { voice, text: text.trim() });
};

for (const w of VOCAB) add('narrator', w.sl);
for (const s of SENTENCES) {
  add('narrator', s.sl);
  for (const t of tokenize(s.sl)) add('narrator', t); // word tiles speak on tap
}
for (const p of allPricePhrases()) add('narrator', p); // "type the number" says the price after checking
for (const t of TIPS) for (const e of t.examples) add('narrator', e.sl);
for (const st of STORIES) {
  for (const line of storyLines(st)) add(line.who === 'you' ? 'narrator' : line.who, line.sl);
  for (const b of st.beats) if (b.t === 'say') b.options.forEach((o) => add('narrator', o));
}
for (const p of PODCASTS) for (const b of p.beats) for (const part of podcastParts(b)) add(part.voice, part.text);
for (const p of PODCASTS) for (const part of radioExtraParts(p)) add(part.voice, part.text); // warm-up + gist
for (const c of CALLS) {
  for (const line of callLines(c)) add(line.who === 'you' ? 'narrator' : line.who, line.sl);
  for (const b of c.beats) if (b.t === 'reply') b.options.forEach((o) => add('narrator', o)); // off replies are spoken too
  for (const r of CONFUSED) add(c.cast, r.sl);
}
for (const s of SECTIONS) add('zlatko', s.ican.sl); // Sections page: Zlatko says what you'll be able to do
for (const a of ADVENTURES) for (const line of adventureLines(a)) add(line.who === 'you' ? 'narrator' : line.who, line.sl);
for (const l of UNITS.flatMap((u) => u.lessons)) {
  for (const e of l.exercises) {
    if (e.type === 'choose' && e.dir === 'en-sl') e.wrong.forEach((x) => add('narrator', x));
    if (e.type === 'dialogue') {
      for (const line of e.lines) add(line.who === 'you' ? 'narrator' : line.who, line.sl);
      e.options.forEach((o) => add('narrator', o));
    }
  }
}

const old: Record<string, string> = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};
const manifest: Record<string, string> = {};
fs.mkdirSync(OUT_DIR, { recursive: true });

// a pronunciation fix gets its own file name: the app caches clips by name forever (src/lib/clipCache.ts),
// so a clip re-rendered under its old name would never reach phones that already have it
const fileFor = (key: string) => {
  const fix = PRONUNCIATION_FIXES[key];
  const id = fix ? `${key}|${fix.name}|${fix.say ?? ''}` : key;
  return crypto.createHash('sha1').update(id).digest('hex').slice(0, 12) + '.mp3';
};
const todo = [...jobs].filter(([key]) => {
  // clip names are a hash of the key, so a clip rendered by an interrupted run is reused too
  const file = PRONUNCIATION_FIXES[key] ? fileFor(key) : old[key] ?? fileFor(key);
  // an empty file is a clip that was cut off mid-download: render it again
  if (!force && fs.existsSync(path.join(OUT_DIR, file)) && fs.statSync(path.join(OUT_DIR, file)).size > 0) {
    manifest[key] = file;
    return false;
  }
  return true;
});
console.log(`${jobs.size} clips, ${todo.length} to render`);

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Official Azure Speech (free F0 tier is plenty): same neural voices, licensed for use in an app.
async function azure(key: string, voice: VoiceId, text: string, out: string) {
  const v = PRONUNCIATION_FIXES[key] ?? VOICES[voice];
  const ssml = `<speak version="1.0" xml:lang="${v.lang}"><voice name="${v.name}"><prosody pitch="${v.pitch}" rate="${v.rate}">${esc(text)}</prosody></voice></speak>`;
  const res = await fetch(`https://${AZURE_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': AZURE_KEY!,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'slovingo-audio',
    },
    body: ssml,
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
}

async function render(key: string, voice: VoiceId, text: string) {
  const v = PRONUNCIATION_FIXES[key] ?? VOICES[voice];
  const file = fileFor(key);
  const tts = AZURE_KEY ? null : new EdgeTTS({ voice: v.name, lang: v.lang, pitch: v.pitch, rate: v.rate, outputFormat: 'audio-24khz-48kbitrate-mono-mp3', timeout: 20000 });
  for (let attempt = 1; ; attempt++) {
    try {
      const spoken = PRONUNCIATION_FIXES[key]?.say ?? text;
      if (tts) await tts.ttsPromise(spoken, path.join(OUT_DIR, file));
      else await azure(key, voice, spoken, path.join(OUT_DIR, file));
      manifest[key] = file;
      return;
    } catch (err) {
      if (attempt >= 6) throw new Error(`${voice} "${text}": ${err}`);
      // the free endpoint rate-limits (429): back off much longer then
      const limited = String(err).includes('429');
      await new Promise((r) => setTimeout(r, (limited ? 20000 : 1000) * attempt));
    }
  }
}

// small worker pool (2 at a time: gentle on the free endpoint)
let i = 0;
let done = 0;
let failed: unknown = null;
await Promise.all(
  Array.from({ length: 2 }, async () => {
    while (i < todo.length && !failed) {
      const [key, job] = todo[i++];
      try {
        await render(key, job.voice, job.text);
      } catch (err) {
        failed = err;
        return;
      }
      if (++done % 25 === 0) console.log(`  ${done}/${todo.length}`);
    }
  }),
);
if (failed) {
  // keep what we have: the next run continues from here
  const partial = Object.fromEntries(Object.entries({ ...old, ...manifest }).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(MANIFEST, JSON.stringify(partial, null, 0).replace(/","/g, '",\n"') + '\n');
  console.error(`stopped after ${done} clips: ${failed}\nRun again later to continue.`);
  process.exit(1);
}

// drop files no longer referenced
const keep = new Set(Object.values(manifest));
for (const f of fs.readdirSync(OUT_DIR)) if (!keep.has(f)) fs.unlinkSync(path.join(OUT_DIR, f));

const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(MANIFEST, JSON.stringify(sorted, null, 0).replace(/","/g, '",\n"') + '\n');
const bytes = fs.readdirSync(OUT_DIR).reduce((n, f) => n + fs.statSync(path.join(OUT_DIR, f)).size, 0);
console.log(`done: ${Object.keys(sorted).length} clips, ${(bytes / 1024 / 1024).toFixed(2)} MB`);
