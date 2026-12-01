import { describe, expect, it } from 'vitest';
import { PATTERNS, expansions, fill } from '../content/patterns';
import { ALL_LESSONS, LESSON_BY_ID } from '../content/units';
import { VOCAB_BY_ID } from '../content/vocab';
import { buildDrill, knownFillers, nearForms, patternBlock, pickPatterns, unlockedPatterns } from './drills';
import { knownByLesson, seededRng } from './build';
import { checkAnswer, checkTiles } from '../lib/answer';
import type { Exercise } from './types';

/** A learner who has finished every lesson up to and including `lessonId`. */
function learnerAt(lessonId: string) {
  const done = new Set<string>();
  for (const l of ALL_LESSONS) {
    done.add(l.id);
    if (l.id === lessonId) break;
  }
  return { learned: knownByLesson(lessonId), done };
}
const everything = learnerAt(ALL_LESSONS[ALL_LESSONS.length - 1].id);

describe('pattern content', () => {
  it('every lesson and word a pattern refers to exists', () => {
    for (const p of PATTERNS) {
      expect(LESSON_BY_ID[p.after], p.id).toBeTruthy();
      for (const id of p.frameWords) expect(VOCAB_BY_ID[id], `${p.id}: ${id}`).toBeTruthy();
      for (const slot of p.slots) for (const x of slot) for (const id of x.needs) expect(VOCAB_BY_ID[id], `${p.id}: ${x.sl} needs ${id}`).toBeTruthy();
    }
  });
  it('the frame words are taught by the lesson that unlocks the pattern', () => {
    for (const p of PATTERNS) for (const id of p.frameWords) expect(knownByLesson(p.after).has(id), `${p.id}: ${id}`).toBe(true);
  });
  it('every filler can be learned somewhere in the course', () => {
    for (const p of PATTERNS) for (const slot of p.slots) for (const x of slot) for (const id of x.needs) expect(everything.learned.has(id), `${p.id}: ${id}`).toBe(true);
  });
  it('fills cleanly: no leftover marks, capitalised, "good" agrees with the gender', () => {
    for (const p of PATTERNS)
      for (const picks of expansions(p)) {
        const s = fill(p, picks);
        for (const t of [s.sl, s.en, ...s.slAlts]) {
          expect(t, p.id).not.toMatch(/[{}]/);
          expect(t[0], t).toBe(t[0].toUpperCase());
        }
      }
    const good = PATTERNS.find((p) => p.id === 'good')!;
    const by = (sl: string) => fill(good, [good.slots[0].find((x) => x.sl === sl)!]).sl;
    expect([by('kruh'), by('kava'), by('mleko')]).toEqual(['Kruh je dober.', 'Kava je dobra.', 'Mleko je dobro.']);
  });
  it('never repeats a filler in one sentence', () => {
    const two = PATTERNS.find((p) => p.id === 'two-things')!;
    expect(expansions(two).some(([a, b]) => a.sl === b.sl)).toBe(false);
  });
});

describe('unlocking', () => {
  it('nothing before the first pattern lesson, then patterns open as lessons are finished', () => {
    const before = learnerAt('u2l2');
    expect(unlockedPatterns(before.learned, before.done)).toEqual([]);
    const pekarna = learnerAt('u2l3');
    expect(unlockedPatterns(pekarna.learned, pekarna.done).map((p) => p.id)).toEqual(['good']);
    expect(unlockedPatterns(everything.learned, everything.done).map((p) => p.id)).toEqual(PATTERNS.map((p) => p.id));
  });
  it('patterns are listed in course order', () => {
    const at = (id: string) => ALL_LESSONS.findIndex((l) => l.id === id);
    for (let i = 1; i < PATTERNS.length; i++) expect(at(PATTERNS[i].after), PATTERNS[i].id).toBeGreaterThanOrEqual(at(PATTERNS[i - 1].after));
  });
  it('sessions rotate: unpractised (newest first), then the ones practised longest ago', () => {
    const open = unlockedPatterns(everything.learned, everything.done);
    const ids = open.map((p) => p.id);
    const fresh = pickPatterns(open, {}, 3, seededRng('a')).map((p) => p.id);
    expect(fresh).toEqual(ids.slice(-3).reverse());
    const lastDone = Object.fromEntries(ids.map((id, i) => [id, 1000 + i]));
    lastDone['where'] = 1; // practised longest ago
    expect(pickPatterns(open, lastDone, 3, seededRng('b')).map((p) => p.id)).toEqual(['where', ids[0], ids[1]]);
  });
  it('"I don\'t have" uses the not ending, with near forms as decoys', () => {
    const p = PATTERNS.find((x) => x.id === 'not-have')!;
    const sentences = expansions(p).map((picks) => fill(p, picks).sl);
    expect(sentences).toContain('Nimam kruha.');
    expect(sentences).toContain('Nimam kave.');
    expect(nearForms('kruh')).toEqual(['kruh', 'kruha', 'kruhu']);
    expect(nearForms('mleko')).toEqual(['mleko', 'mleka', 'mleku']);
  });
  it('"Yesterday I …" accepts the woman\'s form too', () => {
    const p = PATTERNS.find((x) => x.id === 'yesterday')!;
    const s = fill(p, [p.slots[0].find((x) => x.sl === 'gledal film')!]);
    expect(s).toEqual({ sl: 'Včeraj sem gledal film.', slAlts: ['Včeraj sem gledala film.'], en: 'Yesterday I watched a film.' });
    const turn = patternBlock(p, everything.learned, seededRng('y')).find((e) => e.kind === 'type' && e.title.startsWith('Your turn')) as Extract<Exercise, { kind: 'type' }>;
    expect(checkAnswer('Včeraj sem šla na sprehod.', turn.accepted).ok).toBe(true);
    expect(checkAnswer('Včeraj sem grem na sprehod.', turn.accepted).ok).toBe(false);
  });
  it('only uses words the learner knows', () => {
    for (const at of ['u2l3', 'u2l5', 'u4l3', 'u6l3', 'u10l1']) {
      const { learned, done } = learnerAt(at);
      for (let seed = 0; seed < 5; seed++)
        for (const e of buildDrill(learned, done, { rng: seededRng(at + seed) })) for (const id of e.words) expect(learned.has(id), `${at} ${e.kind}: ${id}`).toBe(true);
    }
  });
});

describe('drill exercises', () => {
  const all: Exercise[] = [];
  for (const p of PATTERNS) for (let seed = 0; seed < 8; seed++) all.push(...patternBlock(p, everything.learned, seededRng(p.id + seed)));

  it('each pattern gives an example card, a build, a typing task and an open "your turn"', () => {
    for (const p of PATTERNS) {
      const block = patternBlock(p, everything.learned, seededRng(p.id));
      expect(block[0]).toMatchObject({ kind: 'teach', badge: 'Sentence pattern' });
      expect(block.some((e) => e.kind === 'tiles')).toBe(true);
      expect(block.filter((e) => e.kind === 'type')).toHaveLength(2);
      // a fill-in-the-blank wherever an ending changes (kava → kavo, dober / dobra / dobro)
      const changes = p.sl.includes('{adj}') || p.slots.some((s) => s.some((x) => x.nom));
      expect(block.some((e) => e.kind === 'gap'), `${p.id} fill-in-the-blank`).toBe(changes);
    }
  });
  it('tiles always contain the whole answer', () => {
    for (const e of all) if (e.kind === 'tiles') expect(checkTiles(e.accepted[0].replace(/[.,!?]/g, '').split(' '), e.accepted).ok, e.accepted[0]).toBe(true);
    for (const e of all)
      if (e.kind === 'tiles')
        for (const t of e.accepted[0].replace(/[.,!?]/g, '').split(' ')) expect(e.tiles.some((x) => x.text.toLowerCase() === t.toLowerCase()), `${e.accepted[0]}: ${t}`).toBe(true);
  });
  it('fill in the blank: the right option rebuilds the sentence, the decoys are other forms', () => {
    for (const e of all) {
      if (e.kind !== 'gap') continue;
      const right = e.options.find((o) => o.id === e.answerId)!;
      expect(e.parts[0] + right.fills[0] + e.parts[1]).toBe(e.answerText);
      for (const o of e.options) if (o.id !== e.answerId) expect(e.parts[0] + o.fills[0] + e.parts[1]).not.toBe(e.answerText);
    }
  });
  it('"your turn" accepts any sentence the pattern makes from known words, and rejects the wrong case', () => {
    const like = PATTERNS.find((p) => p.id === 'like')!;
    const turn = patternBlock(like, everything.learned, seededRng('t')).find((e) => e.kind === 'type' && e.title.startsWith('Your turn')) as Extract<Exercise, { kind: 'type' }>;
    expect(checkAnswer('Rad imam pico in glasbo.', turn.accepted).ok).toBe(true);
    expect(checkAnswer('Rada imam vino in sir', turn.accepted).ok).toBe(true);
    expect(checkAnswer('Rad imam pica in glasba', turn.accepted).ok).toBe(false);
    // a learner who only knows some fillers is held to those
    const few = new Set([...like.frameWords, 'kava', 'caj', 'pica']);
    const slots = like.slots.map((s) => knownFillers(s, few));
    expect(slots.every((s) => s.length === 3)).toBe(true);
  });
  it('typing tasks ask in English and expect Slovenian', () => {
    for (const e of all) if (e.kind === 'type') expect([e.promptLang, e.answerLang]).toEqual(['en', 'sl']);
  });
});
