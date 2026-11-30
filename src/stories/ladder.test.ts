import { describe, expect, it } from 'vitest';
import { STORIES, storyLines, type StoryBeat } from '../content/stories';
import { chunk, hear, missing, tf, why } from '../content/ladderKit';
import { hasClip } from '../lib/clips';
import { checkChunk, checkHear, checkMissing, checkTf, checkWhy, hearTiles, hearWords, isLadder, ladderKinds, ladderProblems, missingOptions, missingParts } from './ladder';

type B<K extends StoryBeat['t']> = Extract<StoryBeat, { t: K }>;
const as = <K extends StoryBeat['t']>(b: StoryBeat) => b as B<K>;

describe('ladder beats: answer checking', () => {
  it('true/false', () => {
    const b = as<'tf'>(tf('Nika is a teacher.', false));
    expect(checkTf(b, false)).toBe(true);
    expect(checkTf(b, true)).toBe(false);
  });

  it('chunk: builder splits on | and marks the *answer*', () => {
    const b = as<'chunk'>(chunk('luka', 'Naravnost, | potem | *levo.*', 'Straight ahead, then left.', 'left'));
    expect(b.chunks).toEqual(['Naravnost,', 'potem', 'levo.']);
    expect(b.sl).toBe('Naravnost, potem levo.');
    expect(b.answer).toBe('levo.');
    expect(checkChunk(b, 'levo.')).toBe(true);
    expect(checkChunk(b, 'potem')).toBe(false);
  });

  it('missing phrase: blanks the phrase, offers phrase + typo + others', () => {
    const b = as<'missing'>(missing('gregor', 'Čaj? Kava je dobra!', 'Tea? The coffee is good!', 'Kava', 'Kave', ['Voda']));
    expect(missingParts(b)).toEqual({ before: 'Čaj? ', after: ' je dobra!' });
    expect(missingOptions(b)).toEqual(['Kava', 'Kave', 'Voda']);
    expect(checkMissing(b, 'Kava')).toBe(true);
    expect(checkMissing(b, 'Kave')).toBe(false);
  });

  it('why: first option is right', () => {
    const b = as<'why'>(why('Why?', ['a', 'b', 'c']));
    expect(checkWhy(b, 'a')).toBe(true);
    expect(checkWhy(b, 'b')).toBe(false);
  });

  it('hear: tiles are the words plus decoys; order and accents matter, case and punctuation do not', () => {
    const b = as<'hear'>(hear('marta', 'Dobro, hvala. In vi?', 'Good, thank you. And you?', ['ti', 'dober']));
    expect(hearWords(b.sl)).toEqual(['Dobro', 'hvala', 'In', 'vi']);
    expect(hearTiles(b)).toEqual(['Dobro', 'hvala', 'In', 'vi', 'ti', 'dober']);
    expect(checkHear(b, ['Dobro', 'hvala', 'In', 'vi'])).toBe(true);
    expect(checkHear(b, ['dobro', 'hvala', 'in', 'vi'])).toBe(true);
    expect(checkHear(b, ['Dobro', 'hvala', 'In', 'ti'])).toBe(false);
    expect(checkHear(b, ['hvala', 'Dobro', 'In', 'vi'])).toBe(false);
    expect(checkHear(b, ['Dobro', 'hvala', 'In'])).toBe(false);
    const c = as<'hear'>(hear('nika', 'Super! Lahko noč!', '', ['dan']));
    expect(checkHear(c, ['Super', 'Lahko', 'noc'])).toBe(false);
  });

  it('flags broken beats', () => {
    const bad = {
      id: 'x', title: 'x', blurb: '', cast: 'nika' as const, after: 'u1l1', words: [], verified: false,
      beats: [
        as<'chunk'>(chunk('nika', 'A | B', 'x', 'b')),
        { t: 'missing', who: 'nika', sl: 'Kava je dobra.', en: '', phrase: 'Kava', typo: 'Pivo', wrong: ['Voda'] } as StoryBeat,
        as<'hear'>(hear('nika', 'Kava je dobra.', '', ['kava'])),
      ],
    };
    const probs = ladderProblems(bad).join('\n');
    expect(probs).toMatch(/fewer than 3 chunks/);
    expect(probs).toMatch(/answer is not one of its chunks/);
    expect(probs).toMatch(/typo "Pivo"/);
    expect(probs).toMatch(/decoy "kava" is in the line/);
  });
});

describe('ladder beats: content', () => {
  it('there are 17 stories', () => {
    expect(STORIES).toHaveLength(17);
  });

  it.each(STORIES.map((s) => [s.id, s] as const))('%s: 2–4 ladder beats of 2+ kinds, all references resolve', (_id, s) => {
    expect(ladderProblems(s)).toEqual([]);
    expect(ladderKinds(s).size).toBeGreaterThanOrEqual(2);
  });

  it('all five kinds are used across the stories', () => {
    const all = new Set(STORIES.flatMap((s) => [...ladderKinds(s)]));
    expect([...all].sort()).toEqual(['chunk', 'hear', 'missing', 'tf', 'why']);
  });

  it('every hear line has a voice clip, and re-shown lines stay in storyLines (audio + REVIEW.md)', () => {
    for (const s of STORIES) {
      const lines = storyLines(s).map((l) => l.sl);
      for (const b of s.beats) {
        if (b.t === 'hear') expect(hasClip(b.sl, b.who === 'you' ? 'narrator' : b.who), `${s.id}: ${b.sl}`).toBe(true);
        if (b.t === 'hear' || b.t === 'chunk' || b.t === 'missing') expect(lines).toContain(b.sl);
      }
    }
  });

  it('every story is still unverified', () => {
    for (const s of STORIES) expect(s.verified).toBe(false);
    expect(STORIES.flatMap((s) => s.beats).filter(isLadder).length).toBeGreaterThanOrEqual(17 * 2);
  });
});
