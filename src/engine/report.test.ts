import { describe, expect, it } from 'vitest';
import { describeExercise } from './report';
import { deviceLabel, feedbackUrl } from '../lib/feedback';
import type { Exercise } from './types';

describe('reports', () => {
  it('describes a typed exercise with the accepted answers and mine', () => {
    const ex = { key: 'k', kind: 'type', title: 'Write this in English', prompt: 'Stane en evro.', promptLang: 'sl', answerLang: 'en', accepted: ['It costs one euro.', 'It costs a euro.'] } as Exercise;
    const t = describeExercise(ex, { kind: 'text', value: 'costs one euro' }, 'It costs one euro.', 'u2l3');
    expect(t).toContain('Lesson: u2l3 · type');
    expect(t).toContain('Accepted: It costs one euro. | It costs a euro.');
    expect(t).toContain('My answer: costs one euro');
  });
  it('builds a GitHub issue-form URL that fits', () => {
    const url = feedbackUrl('slovenian', { title: 'Slovenian: u1l1', fields: { exercise: 'x'.repeat(20000) } });
    expect(url).toMatch(/^https:\/\/github\.com\/poyrazkocamis\/slovingo\/issues\/new\?template=slovenian\.yml/);
    expect(url.length).toBeLessThanOrEqual(7000);
  });
  it('device label is only browser + OS', () => {
    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
    expect(deviceLabel(ua)).toMatch(/^Safari on iOS 18\.1/);
  });
});
