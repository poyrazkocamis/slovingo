import { describe, expect, it } from 'vitest';
import { hintSpans } from './hints';

describe('tap-for-meaning hints', () => {
  it('matches phrases before single words and keeps the text intact', () => {
    const text = 'Dober dan, Gregor! En kruh, prosim.';
    const spans = hintSpans(text);
    expect(spans.map((s) => s.text).join('')).toBe(text);
    const dd = spans.find((s) => s.text.startsWith('Dober'));
    expect(dd?.text.trim()).toBe('Dober dan,');
    expect(dd?.hint?.meanings).toContain('good day');
    expect(spans.find((s) => s.text.startsWith('prosim'))?.hint?.meanings).toContain('please');
    expect(spans.find((s) => s.text.startsWith('Gregor'))?.hint).toBeUndefined();
  });
});
