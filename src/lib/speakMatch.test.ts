import { describe, expect, it } from 'vitest';
import { matchSpoken } from './speakMatch';

describe('matchSpoken', () => {
  it('accepts an exact transcript', () => {
    expect(matchSpoken(['Dober dan'], ['Dober dan!']).ok).toBe(true);
  });
  it('ignores case, punctuation and missing diacritics', () => {
    expect(matchSpoken(['zivjo kako si'], ['Živjo, kako si?']).ok).toBe(true);
  });
  it('tolerates a small mis-hearing in a longer word', () => {
    const r = matchSpoken(['hvala lepo prosim'], ['Hvala lepa, prosim.']);
    expect(r.ok).toBe(true);
  });
  it('passes with one missing word out of four or more', () => {
    expect(matchSpoken(['eno kavo prosim'], ['Eno kavo z mlekom, prosim.']).ok).toBe(false);
    expect(matchSpoken(['eno kavo z mlekom'], ['Eno kavo z mlekom, prosim.']).ok).toBe(true);
  });
  it('rejects something unrelated', () => {
    const r = matchSpoken(['lahko noč'], ['Dober dan']);
    expect(r.ok).toBe(false);
    expect(r.words.map((w) => w.ok)).toEqual([false, false]);
  });
  it('one-word targets need that word', () => {
    expect(matchSpoken(['hvala'], ['Hvala!']).ok).toBe(true);
    expect(matchSpoken(['prosim'], ['Hvala!']).ok).toBe(false);
  });
  it('uses the best recogniser alternative and accepted answer', () => {
    expect(matchSpoken(['dober van', 'dober dan'], ['Dober dan']).ok).toBe(true);
    expect(matchSpoken(['zdravo'], ['Živjo!', 'Zdravo!']).ok).toBe(true);
  });
  it('marks which words were heard', () => {
    const r = matchSpoken(['jaz sem'], ['Jaz sem Ana.']);
    expect(r.words).toEqual([
      { text: 'Jaz', ok: true },
      { text: 'sem', ok: true },
      { text: 'Ana.', ok: false },
    ]);
  });
});
