import { describe, expect, it } from 'vitest';
import { buildLesson, buildPractice, lessonSentences, MIN_PRACTICE, paceNewWords, specWords, tokenize } from './build';
import { ALL_LESSONS, UNITS } from '../content/units';
import { VOCAB_BY_ID } from '../content/vocab';
import { SENTENCE_BY_ID } from '../content/sentences';
import { TIP_BY_ID } from '../content/tips';
import { checkTiles } from '../lib/answer';
import { audioKey } from '../lib/voices';
import audioManifest from '../content/audio.json';

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

describe('content integrity', () => {
  it('every referenced word, sentence and tip exists', () => {
    for (const l of ALL_LESSONS) {
      if (l.tip) expect(TIP_BY_ID[l.tip], l.tip).toBeTruthy();
      for (const w of l.newWords) expect(VOCAB_BY_ID[w], `${l.id}: ${w}`).toBeTruthy();
      for (const e of l.exercises) {
        if ('word' in e && e.word) expect(VOCAB_BY_ID[e.word], `${l.id}: ${e.word}`).toBeTruthy();
        if ('sentence' in e && e.sentence) expect(SENTENCE_BY_ID[e.sentence], `${l.id}: ${e.sentence}`).toBeTruthy();
        if (e.type === 'match') e.words.forEach((w) => expect(VOCAB_BY_ID[w], w).toBeTruthy());
      }
    }
  });
  it('units 1 and 2 have five or six lessons each, plus a generated unit review', () => {
    for (const u of UNITS.slice(0, 2)) {
      expect(u.lessons.filter((l) => !l.review).length).toBeGreaterThanOrEqual(5);
      expect(u.lessons.at(-1)?.review).toBe(true);
    }
  });
  it('every Slovenian word and sentence has a pre-rendered audio clip', () => {
    const clips = new Set(Object.keys(audioManifest));
    for (const w of Object.values(VOCAB_BY_ID)) expect(clips.has(audioKey('narrator', w.sl)), w.sl).toBe(true);
    for (const s of Object.values(SENTENCE_BY_ID)) expect(clips.has(audioKey('narrator', s.sl)), s.sl).toBe(true);
  });
});

describe('lesson builder', () => {
  it('builds every lesson with correct answers present in the options', () => {
    for (const l of ALL_LESSONS) {
      const exs = buildLesson(l, { rng: seeded(7) });
      expect(exs.length).toBeGreaterThan(5);
      for (const e of exs) {
        if (e.kind === 'choice' || e.kind === 'listen' || e.kind === 'dialogue') {
          expect(e.options.some((o) => o.id === e.answerId)).toBe(true);
          expect(new Set(e.options.map((o) => o.label)).size).toBe(e.options.length);
        }
        if (e.kind === 'match') for (const p of e.pairs) expect(p.sl.toLowerCase(), `${l.id} match`).not.toBe(p.en.toLowerCase());
        if (e.kind === 'tiles') {
          // the primary answer must be buildable from the tiles
          const res = checkTiles(tokenize(e.accepted[0]), e.accepted);
          expect(res.ok).toBe(true);
          const bank = e.tiles.map((t) => t.text.toLowerCase());
          for (const w of tokenize(e.accepted[0])) expect(bank).toContain(w.toLowerCase());
        }
      }
    }
  });
  it('drops listening exercises when there is no audio', () => {
    const exs = buildLesson(ALL_LESSONS[0], { audio: false });
    expect(exs.some((e) => e.kind === 'listen')).toBe(false);
  });
  it('adds a listening sentence and interleaves older words as review', () => {
    for (const l of ALL_LESSONS.filter((x) => !x.review && lessonSentences(x).length)) {
      expect(buildLesson(l, { rng: seeded(5) }).some((e) => e.kind === 'tiles' && e.audioOnly), l.id).toBe(true);
      expect(buildLesson(l, { rng: seeded(5), audio: false }).some((e) => e.kind === 'tiles' && e.audioOnly), l.id).toBe(false);
    }
    const lesson = ALL_LESSONS.find((l) => l.id === 'u2l2')!;
    const exs = buildLesson(lesson, { rng: seeded(5), review: ['zivjo', 'hvala', 'kruh'] });
    const reviews = exs.filter((e) => e.review);
    expect(reviews).toHaveLength(2);
    for (const r of reviews) expect(r.words.every((w) => !lesson.newWords.includes(w))).toBe(true);
  });
  it('unit reviews have no teaching and lean on production', () => {
    for (const l of ALL_LESSONS.filter((x) => x.review)) {
      const exs = buildLesson(l, { rng: seeded(9) });
      expect(exs.length).toBeGreaterThanOrEqual(8);
      expect(exs.some((e) => e.kind === 'teach')).toBe(false);
      expect(exs.filter((e) => e.kind === 'type' || (e.kind === 'tiles' && e.promptLang === 'en') || (e.kind === 'tiles' && e.audioOnly)).length).toBeGreaterThanOrEqual(4);
    }
  });
  it('builds a practice session from word ids', () => {
    const exs = buildPractice(['kruh', 'kava', 'voda', 'hvala', 'pet'], { rng: seeded(3) });
    expect(exs.length).toBeGreaterThanOrEqual(5);
    expect(exs.every((e) => e.kind !== 'teach')).toBe(true);
  });
});

import { isNearForm } from './build';
describe('near-form distractors', () => {
  it('pairs words that differ only in their ending', () => {
    expect(isNearForm('kava', 'kavo')).toBe(true);
    expect(isNearForm('dober', 'dobro')).toBe(true);
    expect(isNearForm('kava', 'kava')).toBe(false);
    expect(isNearForm('ja', 'je')).toBe(false);
    expect(isNearForm('kruh', 'voda')).toBe(false);
  });
});

describe('replays', () => {
  it('skip "new word" cards when the lesson was finished before', () => {
    const lesson = UNITS[0].lessons[0];
    const first = buildLesson(lesson, { rng: () => 0.3, audio: false });
    const again = buildLesson(lesson, { rng: () => 0.3, audio: false, replay: true });
    expect(first.some((e) => e.kind === 'teach')).toBe(true);
    expect(again.some((e) => e.kind === 'teach')).toBe(false);
    expect(again.length).toBeGreaterThan(3);
  });
  it('adds one speaking exercise only when speaking is enabled', () => {
    const l = ALL_LESSONS.find((x) => !x.review && !x.exercises.every((e) => e.type === 'dialogue'))!;
    const on = buildLesson(l, { rng: seeded(3), speak: true }).filter((e) => e.kind === 'speak');
    expect(on.length).toBe(1);
    expect(on[0].kind === 'speak' && on[0].text.split(/\s+/).length).toBeLessThanOrEqual(6);
    expect(buildLesson(l, { rng: seeded(3) }).some((e) => e.kind === 'speak')).toBe(false);
  });
});

describe('new-word pacing (Duolingo-style)', () => {
  it('every new word is introduced before its first use and practised at least 3 times', () => {
    for (const l of ALL_LESSONS.filter((x) => !x.review)) {
      const specs = paceNewWords(l, l.exercises);
      for (const id of l.newWords) {
        const teach = specs.findIndex((s) => s.type === 'teach' && s.word === id);
        const first = specs.findIndex((s) => specWords(s).includes(id));
        expect(teach, `${l.id}: ${id} has no intro card`).toBeGreaterThanOrEqual(0);
        expect(teach, `${l.id}: ${id} used before its intro`).toBeLessThan(first);
        expect(specs.filter((s) => specWords(s).includes(id)).length, `${l.id}: ${id} practice`).toBeGreaterThanOrEqual(MIN_PRACTICE);
      }
    }
  });
  it('lessons stay at 7 new words or fewer (Duolingo: 5 to 7)', () => {
    for (const l of ALL_LESSONS.filter((x) => !x.review)) expect(l.newWords.length, l.id).toBeLessThanOrEqual(7);
  });
});

describe('content ids', () => {
  it('are unique in every bank', async () => {
    const { VOCAB } = await import('../content/vocab');
    const { SENTENCES } = await import('../content/sentences');
    const { TIPS } = await import('../content/tips');
    const { STORIES } = await import('../content/stories');
    const { PODCASTS } = await import('../content/podcasts');
    const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dupes(VOCAB.map((w) => w.id))).toEqual([]);
    expect(dupes(SENTENCES.map((s) => s.id))).toEqual([]);
    expect(dupes(TIPS.map((t) => t.id))).toEqual([]);
    expect(dupes(ALL_LESSONS.map((l) => l.id))).toEqual([]);
    expect(dupes([...STORIES.map((s) => s.id), ...PODCASTS.map((p) => p.id)])).toEqual([]);
    expect(dupes(PODCASTS.map((p) => String(p.episode)))).toEqual([]);
  });
  it('every lesson tip and unit guide page exists', () => {
    for (const u of UNITS) {
      for (const l of u.lessons) if (l.tip) expect(TIP_BY_ID[l.tip], `${l.id}: ${l.tip}`).toBeTruthy();
      for (const g of u.guide ?? []) expect(TIP_BY_ID[g], `${u.id}: ${g}`).toBeTruthy();
    }
  });
});
