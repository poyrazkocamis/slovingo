import { afterEach, describe, expect, it, vi } from 'vitest';

// node has no localStorage or speech recognition: give it tiny fakes
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
};

type Handlers = { onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
let last: Handlers | null = null;
class FakeRec {
  lang = '';
  interimResults = false;
  maxAlternatives = 1;
  continuous = false;
  onresult = null;
  onerror: Handlers['onerror'] = null;
  onend: Handlers['onend'] = null;
  start() {
    last = this;
  }
  stop() {}
  abort() {}
}
(globalThis as unknown as { window: unknown }).window = { webkitSpeechRecognition: FakeRec };

const { classifyError, listen, recognitionUnavailable, resetRecognitionUnavailable, speakOk } = await import('./listen');

afterEach(() => {
  store.clear();
  vi.useRealTimers();
});

describe('speech recognition errors', () => {
  it('tells a refused microphone apart from recognition that cannot run here', () => {
    expect(classifyError('not-allowed')).toBe('denied');
    expect(classifyError('service-not-allowed')).toBe('unavailable');
    expect(classifyError('language-not-supported')).toBe('unavailable');
    expect(classifyError('no-speech')).toBe('end');
    expect(classifyError('aborted')).toBe('end');
    expect(classifyError('network')).toBe('failed');
    expect(classifyError('audio-capture')).toBe('failed');
  });

  it('service-not-allowed (iPhone: Dictation off or no Slovenian) hides speaking for a while', () => {
    expect(speakOk()).toBe(true);
    const errors: string[] = [];
    listen({ onDone: () => {}, onError: (r) => errors.push(r) });
    last!.onerror!({ error: 'service-not-allowed' });
    last!.onend!();
    expect(errors).toEqual(['unavailable']);
    expect(recognitionUnavailable()).toBe(true);
    expect(speakOk()).toBe(false);
    resetRecognitionUnavailable();
    expect(speakOk()).toBe(true);
  });

  it('a refused microphone does not hide speaking (the learner can allow it)', () => {
    const errors: string[] = [];
    listen({ onDone: () => {}, onError: (r) => errors.push(r) });
    last!.onerror!({ error: 'not-allowed' });
    expect(errors).toEqual(['denied']);
    expect(speakOk()).toBe(true);
  });

  it('the unavailable mark expires after two weeks, so a later fix (Dictation on, new iOS) is noticed', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00'));
    listen({ onDone: () => {}, onError: () => {} });
    last!.onerror!({ error: 'service-not-allowed' });
    expect(speakOk()).toBe(false);
    vi.setSystemTime(new Date('2026-12-16T10:00:00'));
    expect(speakOk()).toBe(true);
  });
});
