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

/**
 * iOS Safari only has the prefixed webkitSpeechRecognition, which runs on Apple's on-device dictation
 * (SFSpeechRecognizer). Two things stop it there:
 * - in a Home Screen web app (standalone) it isn't available at all, so speaking is hidden up front;
 * - when Dictation is off, or the language has no Apple recognizer (Slovenian has none so far), start()
 *   fails at once with `service-not-allowed`. We can't ask which of the two it was, so the first such
 *   failure is remembered for a while and speaking exercises are hidden instead of failing every time.
 */
function iosStandalone(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || (typeof window !== 'undefined' && !!window.matchMedia?.('(display-mode: standalone)').matches && /iP(hone|ad|od)/.test(navigator.userAgent));
}

export const canRecognize = () => ctor() !== null && !iosStandalone();

/** Recognition said it can't run here at all (service-not-allowed / language-not-supported). */
const UNAVAILABLE_KEY = 'slovingo-speak-unavailable-until';
const UNAVAILABLE_DAYS = 14;
export function markRecognitionUnavailable() {
  try {
    localStorage.setItem(UNAVAILABLE_KEY, String(Date.now() + UNAVAILABLE_DAYS * 86_400_000));
  } catch {
    /* storage unavailable: only this lesson drops speaking */
  }
}
export function recognitionUnavailable(): boolean {
  try {
    return Number(localStorage.getItem(UNAVAILABLE_KEY) ?? 0) > Date.now();
  } catch {
    return false;
  }
}
/** Profile / dev: try speaking again (e.g. after turning on Dictation). */
export function resetRecognitionUnavailable() {
  try {
    localStorage.removeItem(UNAVAILABLE_KEY);
  } catch {
    /* nothing to reset */
  }
}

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
/** Profile switch: speaking exercises on (clears a pause and a remembered "can't run here") or off until turned on again. */
export function setSpeakingOn(on: boolean) {
  if (on) {
    resetRecognitionUnavailable();
    try {
      localStorage.removeItem(SPEAK_KEY);
    } catch {
      /* nothing to reset */
    }
  } else pauseSpeaking(60 * 24 * 3650);
}

/** What lesson builders use. */
export const speakOk = () => canRecognize() && !speakingPaused() && !recognitionUnavailable();

export interface Listening {
  stop: () => void;
}

/**
 * Why listening stopped without words:
 * - denied: the microphone permission was refused (`not-allowed`): the user can allow it
 * - unavailable: recognition can't run here (`service-not-allowed`, `language-not-supported`); on iPhone
 *   that means Dictation is off or Slovenian isn't supported. Remembered, so speaking hides for a while.
 * - nothing: no speech heard; failed: anything else (network, no microphone)
 */
export type ListenError = 'denied' | 'unavailable' | 'nothing' | 'failed';

/** Maps a SpeechRecognition error code to what we tell the learner. */
export function classifyError(code: string): ListenError | 'end' {
  if (code === 'not-allowed') return 'denied';
  if (code === 'service-not-allowed' || code === 'language-not-supported') return 'unavailable';
  if (code === 'no-speech' || code === 'aborted') return 'end';
  return 'failed';
}

/**
 * Starts listening. Calls onPartial with interim text, then onDone with all final alternatives
 * (possibly empty if nothing was heard), or onError with a short reason.
 * Must be called synchronously from the tap handler (no await or timer before it): iOS only lets
 * recognition start inside the user gesture. The recognizer asks for the microphone itself, so there's
 * no separate getUserMedia call (awaiting one would lose the gesture).
 */
export function listen(handlers: { onPartial?: (t: string) => void; onDone: (alts: string[]) => void; onError: (reason: ListenError) => void }): Listening {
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
    const kind = classifyError(e.error);
    if (kind === 'end') return done();
    finished = true;
    if (kind === 'unavailable') markRecognitionUnavailable();
    handlers.onError(kind);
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
