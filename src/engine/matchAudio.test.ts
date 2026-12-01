import { describe, expect, it } from 'vitest';
import { AUDIO_PAIRS, MIN_AUDIO_PAIRS, audioMatchable, buildLesson, meaningClash, buildPractice, resolveSpec, toTextMatch } from './build';
import { ALL_LESSONS } from '../content/units';
import { VOCAB, VOCAB_BY_ID } from '../content/vocab';
import { hasClip } from '../lib/clips';
import type { Exercise } from './types';

/** Words with a voice clip, none of which could be mistaken for another in a match (živjo=hi vs zdravo=hello). */
const clipWords = () => VOCAB.filter((w) => audioMatchable(w.id)).reduce<typeof VOCAB>((out, w) => (out.some((o) => meaningClash(o, w)) ? out : [...out, w]), []);

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

type AM = Extract<Exercise, { kind: 'matchAudio' }>;
const isAM = (e: Exercise): e is AM => e.kind === 'matchAudio';
const normal = ALL_LESSONS.filter((l) => !l.review && !l.exercises.every((e) => e.type === 'dialogue'));
const noClip = VOCAB.find((w) => !hasClip(w.sl) && w.sl.toLowerCase() !== w.en.toLowerCase());

describe('audio match: resolving', () => {
  it('keeps only words with a voice clip', () => {
    const withClip = clipWords().slice(0, 4).map((w) => w.id);
    expect(withClip).toHaveLength(4);
    const ids = noClip ? [...withClip, noClip.id] : withClip;
    const ex = resolveSpec({ type: 'matchAudio', words: ids }, null, seeded(1))!;
    expect(ex.kind).toBe('matchAudio');
    expect((ex as AM).pairs.map((p) => p.id)).toEqual(withClip);
    expect(ex.words).toEqual(withClip);
  });

  it('falls back to a normal match when too few words have clips', () => {
    const two = clipWords().slice(0, MIN_AUDIO_PAIRS - 1).map((w) => w.id);
    const ids = noClip ? [...two, noClip.id] : two;
    const ex = resolveSpec({ type: 'matchAudio', words: ids }, null, seeded(1))!;
    expect(ex.kind).toBe('match');
    expect(ex.words).toEqual(ids);
  });

  it('turns into a text match on the same words (Can\'t listen now mid-lesson)', () => {
    const ids = clipWords().slice(0, 4).map((w) => w.id);
    const ex = resolveSpec({ type: 'matchAudio', words: ids }, null, seeded(1)) as AM;
    const t = toTextMatch(ex);
    expect(t.kind).toBe('match');
    expect(t.key).not.toBe(ex.key);
    expect(t.words).toEqual(ex.words);
  });
});

describe('audio match: lessons', () => {
  it('about one per lesson with audio, only clip words, distinct meanings, after their intro cards', () => {
    let lessonsWith = 0;
    for (const lesson of normal)
      for (let seed = 1; seed <= 6; seed++) {
        const out = buildLesson(lesson, { rng: seeded(seed), audio: true });
        const ams = out.filter(isAM);
        expect(ams.length, lesson.id).toBeLessThanOrEqual(1);
        if (!ams.length) continue;
        if (seed === 1) lessonsWith++;
        const am = ams[0];
        expect(am.pairs.length).toBeGreaterThanOrEqual(MIN_AUDIO_PAIRS);
        expect(am.pairs.length).toBeLessThanOrEqual(AUDIO_PAIRS);
        for (const p of am.pairs) {
          expect(hasClip(p.sl), `${lesson.id} ${p.sl}`).toBe(true);
          // a new word of this lesson is heard only after its intro card
          if (lesson.newWords.includes(p.id)) {
            const teach = out.findIndex((e) => e.kind === 'teach' && e.word.id === p.id);
            if (teach !== -1) expect(teach, `${lesson.id} ${p.id}`).toBeLessThan(out.indexOf(am));
          }
        }
        expect(new Set(am.pairs.map((p) => p.en.toLowerCase())).size).toBe(am.pairs.length);
        expect(new Set(am.pairs.map((p) => p.sl.toLowerCase())).size).toBe(am.pairs.length);
      }
    // nearly every lesson teaches a couple of words with clips
    expect(lessonsWith).toBeGreaterThan(normal.length * 0.8);
  }, 20_000); // builds every lesson 6 times: slow on a busy machine

  it('never appears without audio (the normal match stays)', () => {
    for (const lesson of normal) {
      const off = buildLesson(lesson, { rng: seeded(3), audio: false });
      expect(off.some((e) => e.kind === 'matchAudio'), lesson.id).toBe(false);
    }
    // a lesson whose match round would have become an audio match keeps it as a text match
    const lesson = normal.find((l) => buildLesson(l, { rng: seeded(3), audio: true }).filter((e) => e.kind === 'match').length >= 1 && buildLesson(l, { rng: seeded(3), audio: false }).filter((e) => e.kind === 'match').length >= 2)!;
    expect(lesson).toBeTruthy();
  });

  it('authored audio matches become text matches when audio is off', () => {
    const ids = clipWords().slice(0, 4).map((w) => w.id);
    const base = normal[3];
    const lesson = { ...base, exercises: [...base.exercises, { type: 'matchAudio' as const, words: ids }] };
    const off = buildLesson(lesson, { rng: seeded(2), audio: false });
    expect(off.some((e) => e.kind === 'matchAudio')).toBe(false);
    expect(off.some((e) => e.kind === 'match' && e.words.join() === ids.join())).toBe(true);
    const on = buildLesson(lesson, { rng: seeded(2), audio: true });
    expect(on.filter(isAM)).toHaveLength(1); // the authored one, no generated extra
  });
});

describe('audio match: practice', () => {
  const due = VOCAB.filter((w) => audioMatchable(w.id)).slice(10, 18).map((w) => w.id);

  it('the practice match is by ear when audio is on', () => {
    const out = buildPractice(due, { rng: seeded(4), audio: true });
    const am = out.filter(isAM);
    expect(am).toHaveLength(1);
    expect(am[0].pairs).toHaveLength(AUDIO_PAIRS);
    for (const p of am[0].pairs) expect(due).toContain(p.id);
    expect(out.some((e) => e.kind === 'match')).toBe(false);
  });

  it('falls back to a text match when audio is off', () => {
    const out = buildPractice(due, { rng: seeded(4), audio: false });
    expect(out.some((e) => e.kind === 'matchAudio')).toBe(false);
    expect(out.filter((e) => e.kind === 'match')).toHaveLength(1);
  });

  it('only words with clips are heard', () => {
    if (!noClip) return;
    const mixed = [noClip.id, ...due.slice(0, 4)];
    for (let seed = 1; seed <= 8; seed++) {
      const am = buildPractice(mixed, { rng: seeded(seed), audio: true }).filter(isAM);
      for (const p of am.flatMap((a) => a.pairs)) expect(VOCAB_BY_ID[p.id] && hasClip(p.sl)).toBe(true);
    }
  });
});
