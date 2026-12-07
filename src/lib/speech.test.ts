import { describe, expect, it } from 'vitest';
import { pickEnglishVoice } from './speech';

const v = (name: string, lang: string, localService = true) => ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

describe('device fallback: English voice for the radio host', () => {
  it('prefers US English, skips novelty voices and Slovenian', () => {
    const voices = [v('Lado', 'sl-SI'), v('Bubbles', 'en-US'), v('Daniel', 'en-GB'), v('Samantha', 'en-US')];
    expect(pickEnglishVoice(voices)?.name).toBe('Samantha');
  });
  it('falls back to any English voice', () => {
    expect(pickEnglishVoice([v('Lado', 'sl-SI'), v('Karen', 'en_AU')])?.name).toBe('Karen');
  });
  it('returns null without English voices', () => {
    expect(pickEnglishVoice([v('Lado', 'sl-SI')])).toBeNull();
  });
});
