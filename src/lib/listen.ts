/**
 * Speech recognition for speaking exercises (Web Speech API, lang sl-SI).
 * iOS Safari exposes it as webkitSpeechRecognition. Feature-detected; when missing or paused,
 * lesson builders simply leave speaking exercises out.
 */

type Rec = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function ctor(): (new () => Rec) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const canRecognize = () => ctor() !== null;

/** "Can't speak now": speaking exercises are skipped for an hour (localStorage, survives reloads). */
const SPEAK_KEY = 'slovingo-speak-off-until';
export function pauseSpeaking(minutes = 60) {
  try {
    localStorage.setItem(SPEAK_KEY, String(Date.now() + minutes * 60_000));
  } catch {
    /* storage unavailable: only this lesson skips speaking */
  }
}
export function speakingPaused(): boolean {
  try {
    return Number(localStorage.getItem(SPEAK_KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
}
/** What lesson builders use. */
export const speakOk = () => canRecognize() && !speakingPaused();

export interface Listening {
  stop: () => void;
}

/**
 * Starts listening. Calls onPartial with interim text, then onDone with all final alternatives
 * (possibly empty if nothing was heard), or onError with a short reason.
 */
export function listen(handlers: { onPartial?: (t: string) => void; onDone: (alts: string[]) => void; onError: (reason: 'denied' | 'nothing' | 'failed') => void }): Listening {
  const C = ctor();
  if (!C) {
    handlers.onError('failed');
    return { stop() {} };
  }
  const rec = new C();
  rec.lang = 'sl-SI';
  rec.interimResults = true;
  rec.maxAlternatives = 5;
  rec.continuous = false;
  let alts: string[] = [];
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    if (alts.length) handlers.onDone(alts);
    else handlers.onError('nothing');
  };
  rec.onresult = (e) => {
    const res = e.results[e.results.length - 1];
    const list: string[] = [];
    for (let i = 0; i < res.length; i++) list.push(res[i].transcript);
    if (res.isFinal) alts = list;
    else handlers.onPartial?.(list[0] ?? '');
    if (!res.isFinal) alts = alts.length ? alts : list;
  };
  rec.onerror = (e) => {
    if (finished) return;
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      finished = true;
      handlers.onError('denied');
    } else if (e.error === 'no-speech' || e.error === 'aborted') done();
    else {
      finished = true;
      handlers.onError('failed');
    }
  };
  rec.onend = done;
  try {
    rec.start();
  } catch {
    finished = true;
    handlers.onError('failed');
  }
  // safety stop after 8 s
  const t = setTimeout(() => rec.stop(), 8000);
  return {
    stop() {
      clearTimeout(t);
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    },
  };
}
