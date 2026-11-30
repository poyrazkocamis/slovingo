import { describe, expect, it } from 'vitest';
import { LEGENDARY_MAX, LEGENDARY_MIN, buildLegendary, canLegendary, knownByLesson, lessonSentences, specWords } from './build';
import { ALL_LESSONS, LESSON_BY_ID } from '../content/units';
import type { Exercise } from './types';

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

const eligible = ALL_LESSONS.filter(canLegendary);
const production = (e: Exercise) =>
  (e.kind === 'tiles' && e.promptLang === 'en') || (e.kind === 'type' && e.answerLang === 'sl') || e.kind === 'gap2' || e.kind === 'number' || e.kind === 'matchAudio';
const audioOnly = (e: Exercise) => e.kind === 'listen' || e.kind === 'matchAudio' || ((e.kind === 'tiles' || e.kind === 'type') && !!e.audioOnly);

describe('legendary builder', () => {
  it('is offered on normal lessons only', () => {
    expect(eligible.length).toBeGreaterThan(40);
    expect(ALL_LESSONS.filter((l) => l.review).some(canLegendary)).toBe(false);
  });

  for (const audio of [true, false])
    it(`builds 12–14 exercises with no intro cards, tips or speaking (audio ${audio ? 'on' : 'off'})`, () => {
      for (const l of eligible)
        for (let seed = 1; seed <= 4; seed++) {
          const ex = buildLegendary(l, { rng: seeded(seed * 97), audio });
          const ctx = `${l.id} seed ${seed}: ${ex.map((e) => e.kind).join(',')}`;
          expect(ex.length, ctx).toBeGreaterThanOrEqual(LEGENDARY_MIN);
          expect(ex.length, ctx).toBeLessThanOrEqual(LEGENDARY_MAX);
          expect(ex.some((e) => e.kind === 'teach' || e.kind === 'say' || e.kind === 'speak'), ctx).toBe(false);
          expect(new Set(ex.map((e) => e.key)).size).toBe(ex.length);
          if (!audio) expect(ex.some(audioOnly), ctx).toBe(false);
        }
    });

  it('leans on production: most exercises are en→sl tiles, typing, gap2, number or audio match', () => {
    for (const l of eligible) {
      const ex = buildLegendary(l, { rng: seeded(7), audio: true });
      const prod = ex.filter(production).length;
      expect(prod, l.id).toBeGreaterThanOrEqual(Math.ceil(ex.length / 2));
      if (lessonSentences(l).length) expect(ex.some((e) => e.kind === 'tiles' && e.promptLang === 'en'), l.id).toBe(true);
      expect(ex.some((e) => e.kind === 'type' && e.answerLang === 'sl'), l.id).toBe(true);
    }
  });

  it('uses the new kinds where the lesson has them', () => {
    const kinds = (id: string, audio = true) => buildLegendary(LESSON_BY_ID[id], { rng: seeded(3), audio }).map((e) => e.kind);
    expect(kinds('u2l2')).toContain('number'); // a numbers lesson
    expect(eligible.filter((l) => kinds(l.id).includes('matchAudio')).length).toBeGreaterThan(eligible.length * 0.8);
    expect(eligible.filter((l) => kinds(l.id).includes('gap2') || kinds(l.id).includes('gap')).length).toBeGreaterThan(eligible.length / 2);
    expect(eligible.some((l) => kinds(l.id, false).includes('matchAudio'))).toBe(false);
  });

  it('only practises what the learner has met by then (no new words)', () => {
    for (const l of eligible) {
      const known = new Set([...knownByLesson(l.id), ...l.exercises.flatMap(specWords)]);
      const ex = buildLegendary(l, { rng: seeded(5) });
      const stray = ex.flatMap((e) => e.words).filter((id) => !known.has(id));
      expect(stray, l.id).toEqual([]);
    }
  });
});
