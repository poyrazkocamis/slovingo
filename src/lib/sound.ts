/**
 * Procedural sound effects: everything is synthesised with the Web Audio API.
 * No audio files. Call `sfx.correct()` etc. Respects the global mute flag.
 */

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(m: boolean) {
  muted = m;
}

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  // iOS also has 'interrupted' (a call, Siri, another app's sound)
  if (ctx.state !== 'running') void ctx.resume();
  return ctx;
}

interface ToneOpts {
  freq: number;
  to?: number; // glide target
  type?: OscillatorType;
  start?: number; // seconds offset
  dur?: number;
  vol?: number;
  attack?: number;
}

function tone(o: ToneOpts) {
  const a = ac();
  if (!a || muted) return;
  const t0 = a.currentTime + (o.start ?? 0);
  const dur = o.dur ?? 0.15;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  const vol = o.vol ?? 0.18;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack ?? 0.01));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(start: number, dur: number, vol: number, filterFreq: number) {
  const a = ac();
  if (!a || muted) return;
  const t0 = a.currentTime + start;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = a.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t0);
}

// Pentatonic-ish semitone offsets used for rising combo steps
const semis = (base: number, n: number) => base * Math.pow(2, n / 12);

export const sfx = {
  tap() {
    tone({ freq: 520, to: 380, type: 'triangle', dur: 0.06, vol: 0.12 });
  },
  /** letter tiles: each letter a step higher */
  spell(step: number) {
    tone({ freq: semis(440, [0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(step, 8)]), type: 'triangle', dur: 0.1, vol: 0.13 });
  },
  select() {
    tone({ freq: 660, to: 760, type: 'triangle', dur: 0.08, vol: 0.12 });
  },
  correct() {
    tone({ freq: 784, type: 'triangle', dur: 0.12, vol: 0.18 });
    tone({ freq: 1175, type: 'triangle', start: 0.09, dur: 0.22, vol: 0.18 });
    tone({ freq: 2350, type: 'sine', start: 0.09, dur: 0.18, vol: 0.04 });
  },
  wrong() {
    tone({ freq: 220, to: 165, type: 'square', dur: 0.18, vol: 0.06 });
    tone({ freq: 196, to: 147, type: 'triangle', start: 0.12, dur: 0.25, vol: 0.14 });
  },
  /** step = combo count; pitch rises with every step */
  combo(step: number) {
    const s = Math.min(step, 14);
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33];
    const f = semis(523, scale[s]);
    tone({ freq: f, type: 'square', dur: 0.09, vol: 0.05 });
    tone({ freq: f * 2, type: 'sine', start: 0.05, dur: 0.16, vol: 0.08 });
  },
  complete() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.11, dur: 0.28, vol: 0.16 }));
    tone({ freq: 1568, type: 'sine', start: 0.44, dur: 0.6, vol: 0.08 });
    tone({ freq: 1319, type: 'triangle', start: 0.44, dur: 0.6, vol: 0.12 });
  },
  chest() {
    noise(0, 0.25, 0.25, 900); // creak/rattle
    tone({ freq: 196, to: 98, type: 'square', dur: 0.12, vol: 0.06 });
    const sparkle = [1568, 1976, 2349, 2637, 3136];
    sparkle.forEach((f, i) => tone({ freq: f, type: 'sine', start: 0.28 + i * 0.06, dur: 0.25, vol: 0.07 }));
  },
  levelUp() {
    const notes = [392, 523, 659, 784, 1047, 1319];
    notes.forEach((f, i) => tone({ freq: f, type: 'square', start: i * 0.07, dur: 0.14, vol: 0.05 }));
    tone({ freq: 1568, type: 'triangle', start: 0.42, dur: 0.7, vol: 0.14 });
  },
  tick() {
    tone({ freq: 1400 + Math.random() * 200, type: 'sine', dur: 0.03, vol: 0.05 });
  },
  pop() {
    tone({ freq: 300, to: 900, type: 'sine', dur: 0.08, vol: 0.14 });
  },
  whoosh() {
    noise(0, 0.22, 0.12, 1800);
  },
  /** One ring of the incoming-call tone (~1.3 s): a bright marimba-ish trill, played every ~2.4 s while ringing. */
  ring() {
    const motif = [784, 988, 1175, 988, 784, 988, 1175, 1319];
    motif.forEach((f, i) => {
      tone({ freq: f, type: 'triangle', start: i * 0.14, dur: 0.16, vol: 0.13 });
      tone({ freq: f * 2, type: 'sine', start: i * 0.14, dur: 0.09, vol: 0.03 });
    });
  },
  /** The call connects: a short rising blip. */
  pickup() {
    tone({ freq: 660, type: 'sine', dur: 0.08, vol: 0.12 });
    tone({ freq: 990, type: 'sine', start: 0.09, dur: 0.12, vol: 0.12 });
  },
  /** The call ends: three soft falling beeps. */
  hangup() {
    [620, 520, 440].forEach((f, i) => tone({ freq: f, type: 'sine', start: i * 0.16, dur: 0.12, vol: 0.12 }));
  },
};

/** iOS needs audio to be unlocked inside a user gesture; call once on first tap. */
export function unlockAudio() {
  const a = ac();
  if (!a) return;
  const b = a.createBuffer(1, 1, 22050);
  const s = a.createBufferSource();
  s.buffer = b;
  s.connect(a.destination);
  s.start(0);
}
