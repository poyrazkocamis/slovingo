import { describe, expect, it } from 'vitest';
import { GIST_QUESTION, PODCASTS, isQuestion, podcastParts, radioExtraParts, warmupWords, type PodcastBeat } from '../content/podcasts';
import { VOCAB_BY_ID } from '../content/vocab';
import { hasClip } from '../lib/clips';
import { backIndex, bare, canForward, checkChoice, checkPick, checkTf, hear3Chips, hear3Speaker, interactions, radioAccuracy, radioProblems, rng, warmupOrder } from './radio';

type B<K extends PodcastBeat['t']> = Extract<PodcastBeat, { t: K }>;
const hear: B<'hear3'> = { t: 'hear3', line: 'Rada imam kavo.', picks: ['rada', 'imam', 'kavo'], twins: ['rad', 'kava'] };

describe('radio questions: checking', () => {
  it('select 3 words you hear: picks are right, twins are wrong, case and accents do not matter', () => {
    expect(checkPick(hear, 'kavo')).toBe(true);
    expect(checkPick(hear, 'Rada')).toBe(true);
    expect(checkPick(hear, 'kava')).toBe(false);
    expect(checkPick(hear, 'rad')).toBe(false);
    const accented: B<'hear3'> = { t: 'hear3', line: 'Dežuje. Gremo v kino!', picks: ['dežuje', 'gremo', 'kino'], twins: ['grem', 'kina'] };
    expect(checkPick(accented, 'DEZUJE')).toBe(true);
  });
  it('chips are the picks plus the twins, each once', () => {
    const chips = hear3Chips(hear, rng(3));
    expect(chips).toHaveLength(5);
    expect([...chips].sort()).toEqual(['imam', 'kava', 'kavo', 'rad', 'rada']);
  });
  it('true/false', () => {
    const b: B<'tf'> = { t: 'tf', statement: 'Luka is going to Pohorje.', answer: true };
    expect(checkTf(b, true)).toBe(true);
    expect(checkTf(b, false)).toBe(false);
  });
  it('multiple choice and gist: the first option', () => {
    const b: B<'gist'> = { t: 'gist', options: ['Coffee', 'Buses', 'Flags'] };
    expect(checkChoice(b, 'Coffee')).toBe(true);
    expect(checkChoice(b, 'Buses')).toBe(false);
  });
  it('bare() drops punctuation, case and accents', () => {
    expect(bare('Rdečo,')).toBe('rdeco');
  });
});

describe('radio playback rules', () => {
  it('forward stops at the live point, back never goes below 0', () => {
    expect(canForward(3, 5)).toBe(true);
    expect(canForward(5, 5)).toBe(false);
    expect(backIndex(0)).toBe(0);
    expect(backIndex(4)).toBe(3);
  });
  it('accuracy counts each mistake as another try', () => {
    expect(radioAccuracy(6, 0)).toBe(1);
    expect(radioAccuracy(6, 2)).toBe(0.75);
  });
  it('warm-up order: every word twice, mixed, no word twice in a row', () => {
    for (const n of [3, 4])
      for (let seed = 1; seed < 40; seed++) {
        const o = warmupOrder(n, seed);
        expect(o).toHaveLength(n * 2);
        for (let i = 0; i < n; i++) expect(o.filter((x) => x === i)).toHaveLength(2);
        o.forEach((x, i) => i > 0 && expect(x).not.toBe(o[i - 1]));
        expect(o.every((v, i) => v === o[i % n])).toBe(false);
      }
    expect(warmupOrder(4, 7)).toEqual(warmupOrder(4, 7));
  });
});

describe('radio episodes: data', () => {
  it('there are 8 episodes, numbered 1–8', () => {
    expect(PODCASTS.map((p) => p.episode).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it('every episode passes the content check', () => {
    expect(PODCASTS.flatMap((p) => radioProblems(p, (id) => !!VOCAB_BY_ID[id]))).toEqual([]);
  });
  it('the content check catches broken beats', () => {
    const p = PODCASTS[0];
    const broken = { ...p, warmup: ['zivjo', 'nope'], beats: [...p.beats.filter((b) => b.t !== 'gist'), { t: 'hear3', line: 'Kje je postaja?', picks: ['kje'], twins: ['kje'] } as PodcastBeat] };
    const probs = radioProblems(broken).join('\n');
    expect(probs).toMatch(/warm-up word is not in the vocabulary/);
    expect(probs).toMatch(/gist/);
    expect(probs).toMatch(/not an earlier Slovenian line/);
    expect(probs).toMatch(/exactly 3 picks/);
  });
  it('everything is unverified', () => {
    for (const p of PODCASTS) expect(p.verified, p.id).toBe(false);
  });
  it('every hear3 line has a speaker and a clip in their voice', () => {
    for (const p of PODCASTS)
      for (const b of p.beats)
        if (b.t === 'hear3') {
          const who = hear3Speaker(p, b);
          expect(who, `${p.id}: ${b.line}`).toBeTruthy();
          expect(hasClip(b.line, who!), `${p.id}: ${b.line}`).toBe(true);
        }
  });
  it('warm-up words, the intro and the gist question have clips', () => {
    for (const p of PODCASTS) {
      for (const part of radioExtraParts(p)) expect(hasClip(part.text, part.voice), `${p.id}: ${part.voice} ${part.text}`).toBe(true);
      for (const b of p.beats) for (const part of podcastParts(b)) expect(hasClip(part.text, part.voice), `${p.id}: ${part.text}`).toBe(true);
    }
  });
  it('questions make no audio of their own and every episode has 5–7 interaction points', () => {
    for (const p of PODCASTS) {
      for (const b of p.beats) if (isQuestion(b)) expect(podcastParts(b)).toEqual([]);
      expect(interactions(p), p.id).toBeGreaterThanOrEqual(5);
      expect(interactions(p), p.id).toBeLessThanOrEqual(7);
      expect(warmupWords(p).length, p.id).toBeGreaterThanOrEqual(3);
    }
    expect(GIST_QUESTION.sl).toBe('O čem je bila oddaja?');
  });
});
