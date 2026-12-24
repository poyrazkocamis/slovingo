/**
 * Audio interface.
 *  1. Pre-rendered neural clips (public/audio, see scripts/gen-audio.ts): offline, same on every device,
 *     one distinct voice per character.
 *  2. Fallback for any text without a clip: Web Speech API with an sl-SI voice, if the device has one.
 * A live TTS service can still be plugged in by implementing `Speaker` and calling `setSpeaker()`.
 */
import manifest from '../content/audio.json';
import lipsync from '../content/lipsync.json';
import { VOICES, type VoiceId } from './voices';
import { clipFile } from './clips';

export type { VoiceId };

export interface SpeakOpts {
  slow?: boolean;
  voice?: VoiceId;
  onEnd?: () => void;
}

export interface Speaker {
  /** Resolves true when Slovenian audio can be played. */
  available(): Promise<boolean>;
  /** True if this exact text can be spoken (clip exists or a live voice is present). */
  canSay(text: string): boolean;
  speak(text: string, opts?: SpeakOpts): void;
  stop(): void;
}

// ───── lip-sync: who is speaking right now, and how open their mouth is ─────
type Speaking = { voice: VoiceId; file: string | null; t0: number; text: string; rate: number };
let speaking: Speaking | null = null;
const listeners = new Set<() => void>();
const TRACKS = lipsync as Record<string, string>;
let clipEl: HTMLAudioElement | null = null;

function setSpeaking(s: Speaking | null) {
  speaking = s;
  listeners.forEach((l) => l());
}
/** Subscribe to speech start/stop. Returns an unsubscribe function. */
export function onSpeech(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
/** Is this voice talking right now? */
export const isSpeaking = (voice: VoiceId) => speaking?.voice === voice;
/** The voice talking right now, if any. */
export const speakingVoice = (): VoiceId | null => speaking?.voice ?? null;
/** Lip-sync track of a clip file (src/content/lipsync.json), if one was computed. */
export const lipsyncTrack = (file: string | null | undefined): string | null => (file ? TRACKS[file] ?? null : null);
/**
 * What is being said right now and how far along it is (for the karaoke highlight).
 * Clips: `t` and `duration` are media seconds (slowed playback stays in sync with the lip-sync track).
 * Device voice: `t` is elapsed time and `duration` a rough estimate from the text length.
 */
export function speechClock(): { text: string; voice: VoiceId; file: string | null; t: number; duration: number | null } | null {
  if (!speaking) return null;
  if (speaking.file && clipEl) {
    const d = clipEl.duration;
    return { text: speaking.text, voice: speaking.voice, file: speaking.file, t: clipEl.currentTime, duration: Number.isFinite(d) ? d : null };
  }
  const t = ((performance.now() - speaking.t0) / 1000) * speaking.rate;
  return { text: speaking.text, voice: speaking.voice, file: null, t, duration: Math.max(0.6, speaking.text.length * 0.068) };
}
/**
 * Mouth openness for a voice: 0 closed, 1 half, 2 open; null when that voice isn't speaking.
 * Clips follow their pre-computed loudness track (scripts/gen-lipsync.mjs) at the audio's current time,
 * so slowed-down playback stays in sync. Device-voice fallback has no track and flaps naturally.
 */
export function mouthFor(voice: VoiceId): 0 | 1 | 2 | null {
  if (!speaking || speaking.voice !== voice) return null;
  if (speaking.file && clipEl) {
    const track = TRACKS[speaking.file];
    if (track) return Number(track[Math.floor(clipEl.currentTime / 0.04)] ?? 0) as 0 | 1 | 2;
  }
  const t = (performance.now() - speaking.t0) / 1000;
  const v = Math.sin(t * 17) + Math.sin(t * 7.3) * 0.6;
  return v > 0.7 ? 2 : v > -0.2 ? 1 : 0;
}

/** iOS / macOS novelty voices that should never read the course. */
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley/i;
const langOf = (v: SpeechSynthesisVoice) => (v.lang ?? '').toLowerCase().replace('_', '-');

/** The device's best English voice for Zlatko's English lines (US first, then UK, then any English). */
export function pickEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const en = voices.filter((v) => langOf(v).startsWith('en') && !NOVELTY.test(v.name));
  const rank = (v: SpeechSynthesisVoice) => (langOf(v) === 'en-us' ? 0 : langOf(v) === 'en-gb' ? 1 : 2) - (v.localService ? 0.5 : 0);
  return [...en].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

class WebSpeechSpeaker implements Speaker {
  private voice: SpeechSynthesisVoice | null = null;
  private enVoice: SpeechSynthesisVoice | null = null;
  private ready: Promise<boolean> | null = null;

  available(): Promise<boolean> {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return resolve(false);
      const find = () => {
        const voices = window.speechSynthesis.getVoices();
        this.voice = voices.find((v) => langOf(v).startsWith('sl') && !NOVELTY.test(v.name)) ?? voices.find((v) => langOf(v).startsWith('sl')) ?? null;
        this.enVoice = pickEnglishVoice(voices);
        return !!this.voice;
      };
      if (find()) return resolve(true);
      const timer = setTimeout(() => resolve(find()), 1500);
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        if (find()) {
          clearTimeout(timer);
          resolve(true);
        }
      });
    });
    return this.ready;
  }

  canSay() {
    return !!this.voice;
  }

  speak(text: string, opts?: SpeakOpts) {
    if (!this.voice || typeof window === 'undefined') return opts?.onEnd?.();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    // English lines (Zlatko hosting the radio) must never go to the Slovenian voice
    if (VOICES[opts?.voice ?? 'narrator'].lang.startsWith('en')) {
      if (this.enVoice) u.voice = this.enVoice;
      u.lang = this.enVoice?.lang ?? 'en-US';
    } else {
      u.voice = this.voice;
      u.lang = this.voice.lang;
    }
    u.rate = opts?.slow ? 0.6 : 0.95;
    const voice = opts?.voice ?? 'narrator';
    u.onstart = () => setSpeaking({ voice, file: null, t0: performance.now(), text, rate: u.rate / 0.95 });
    u.onend = () => {
      if (speaking?.voice === voice && !speaking.file) setSpeaking(null);
      opts?.onEnd?.();
    };
    window.speechSynthesis.speak(u);
  }

  stop() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }
}

const CLIPS = manifest as Record<string, string>;
const BASE = `${import.meta.env.BASE_URL}audio/`;

/**
 * Plays pre-rendered clips through ONE reused <audio> element. iOS Safari only lets an element play
 * programmatically after it has been started from a user gesture, so `unlockSpeech()` primes it on the
 * first tap; after that, prompts can auto-play when an exercise appears.
 */
class ClipSpeaker implements Speaker {
  private el: HTMLAudioElement | null = null;
  private onEnd: (() => void) | null = null;
  private pending: Speaking | null = null;
  /** Counts lines: a late "failed" from an older line must never end the one playing now. */
  private turn = 0;
  private wait: ReturnType<typeof setTimeout> | undefined;
  constructor(private fallback: Speaker) {}

  private audio() {
    if (!this.el && typeof Audio !== 'undefined') {
      this.el = new Audio();
      this.el.preload = 'auto';
      this.el.addEventListener('ended', () => this.finish());
      this.el.addEventListener('error', () => this.failed(this.turn));
      this.el.addEventListener('playing', () => this.pending && setSpeaking(this.pending));
      clipEl = this.el;
    }
    return this.el;
  }

  /** The clip can't play (offline and not cached, sound blocked): leave time to read the line, then go on. */
  private failed(turn: number) {
    if (turn !== this.turn || !this.pending) return;
    const text = this.pending.text;
    this.pending = null;
    if (speaking?.file) setSpeaking(null);
    this.wait = setTimeout(() => turn === this.turn && this.finish(), Math.min(4500, 700 + text.length * 65));
  }

  private finish() {
    clearTimeout(this.wait);
    this.pending = null;
    if (speaking?.file) setSpeaking(null);
    const cb = this.onEnd;
    this.onEnd = null;
    cb?.();
  }

  /** Clip file for text, preferring the requested voice, then the narrator. */
  clipFor(text: string, voice: VoiceId = 'narrator') {
    return clipFile(text, voice);
  }

  async available() {
    if (Object.keys(CLIPS).length) {
      void this.fallback.available();
      return true;
    }
    return this.fallback.available();
  }

  canSay(text: string) {
    return !!this.clipFor(text) || this.fallback.canSay(text);
  }

  speak(text: string, opts: SpeakOpts = {}) {
    const file = this.clipFor(text, opts.voice);
    const el = this.audio();
    if (!file || !el) return this.fallback.speak(text, opts);
    this.stop();
    this.onEnd = opts.onEnd ?? null;
    el.src = BASE + file;
    this.pending = { voice: opts.voice ?? 'narrator', file, t0: performance.now(), text, rate: opts.slow ? 0.72 : 1 };
    // `__slovingoAudioRate` is a test-only speed-up (scripts/play-extra.mjs plays whole radio episodes)
    el.playbackRate = (opts.slow ? 0.72 : 1) * ((globalThis as { __slovingoAudioRate?: number }).__slovingoAudioRate ?? 1);
    // keep the voice's pitch when slowed down
    (el as HTMLAudioElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch = true;
    el.preservesPitch = true;
    const turn = this.turn;
    el.play().catch(() => this.failed(turn));
  }

  stop() {
    this.turn++;
    this.fallback.stop();
    if (this.el && !this.el.paused) this.el.pause();
    this.finish();
  }

  unlock() {
    const el = this.audio();
    if (!el || el.dataset.unlocked || this.pending) return;
    // a tiny silent wav, played inside the user gesture
    el.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
    el.play().then(
      () => (el.dataset.unlocked = '1'),
      () => {},
    );
  }
}

const clipSpeaker = new ClipSpeaker(new WebSpeechSpeaker());
let speaker: Speaker = clipSpeaker;

export function setSpeaker(s: Speaker) {
  speaker = s;
}
export function getSpeaker(): Speaker {
  return speaker;
}

// Cached availability flag for synchronous UI decisions
let audioOk = Object.keys(CLIPS).length > 0;
export const audioReady = speaker.available().then((ok) => (audioOk = ok));
export const hasAudio = () => audioOk;
export const canSay = (text: string) => audioOk && speaker.canSay(text);

export function say(text: string, slow = false, voice?: VoiceId, onEnd?: () => void) {
  speaker.speak(text, { slow, voice, onEnd });
}
export const stopSpeech = () => speaker.stop();

/** "Can't listen now": listening exercises pause for a while (kept in sessionStorage, per app session). */
const LISTEN_KEY = 'slovingo-listen-off-until';
export function pauseListening(minutes = 15) {
  try {
    sessionStorage.setItem(LISTEN_KEY, String(Date.now() + minutes * 60_000));
  } catch {
    /* storage unavailable: pause only applies to the current lesson */
  }
}
export function listeningPaused(): boolean {
  try {
    return Number(sessionStorage.getItem(LISTEN_KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
}
/** Audio available AND not paused by the learner: what lesson builders should use. */
export const listenOk = () => hasAudio() && !listeningPaused();
export const unlockSpeech = () => clipSpeaker.unlock();
