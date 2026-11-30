import { describe, expect, it } from 'vitest';
import { buildLesson, buildPractice, canGap, gapCandidates, isEndingVariant, resolveSpec } from './build';
import { ALL_LESSONS } from '../content/units';
import { SENTENCES, SENTENCE_BY_ID } from '../content/sentences';
import type { Exercise } from './types';

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

type Gap = Extract<Exercise, { kind: 'gap' | 'gap2' }>;
const isGap = (e: Exercise): e is Gap => e.kind === 'gap' || e.kind === 'gap2';
const norm = (t: string) => t.toLowerCase().replace(/[.,!?]/g, '').trim();

/** Every rule a generated gap exercise must follow. */
function expectValidGap(e: Gap) {
  const s = Object.values(SENTENCE_BY_ID).find((x) => x.sl === e.answerText)!;
  expect(s, e.answerText).toBeTruthy();
  const blanks = e.kind === 'gap' ? 1 : 2;
  expect(e.parts.length).toBe(blanks + 1);
  expect(e.options.length).toBe(3);
  // the answer is always there, and it rebuilds the sentence
  const right = e.options.filter((o) => o.id === e.answerId);
  expect(right.length).toBe(1);
  const fill = (fills: string[]) => e.parts.map((p, i) => p + (fills[i] ?? '')).join('');
  expect(fill(right[0].fills)).toBe(s.sl);
  // no duplicate or identical options, every option fills every blank
  const labels = e.options.map((o) => o.label.toLowerCase());
  expect(new Set(labels).size).toBe(3);
  expect(new Set(e.options.map((o) => o.id)).size).toBe(3);
  for (const o of e.options) {
    expect(o.fills.length).toBe(blanks);
    expect(o.label).toBe(o.fills.join(' … '));
  }
  // a wrong option never makes an accepted sentence (rad/rada both fit → never offered as a distractor)
  const accepted = [s.sl, ...(s.slAlts ?? [])].map(norm);
  for (const o of e.options.filter((o) => o.id !== e.answerId)) expect(accepted).not.toContain(norm(fill(o.fills)));
  // distractors are endings of the blanked word, not other words
  for (const o of e.options.filter((o) => o.id !== e.answerId))
    o.fills.forEach((f, i) => {
      const a = right[0].fills[i];
      // same word, or another ending of it (short nouns: ura / ure share all but the last letter)
      const ok = f === a || isEndingVariant(f, a) || (f.length === a.length && f.slice(0, -1).toLowerCase() === a.slice(0, -1).toLowerCase());
      expect(ok, `${f} vs ${a}`).toBe(true);
    });
  expect(e.meaning).toBe(s.en);
}

describe('fill in the blank', () => {
  it('near-forms are endings of the same word, not lookalikes', () => {
    expect(isEndingVariant('kava', 'kavo')).toBe(true);
    expect(isEndingVariant('dober', 'dobro')).toBe(true);
    expect(isEndingVariant('imam', 'imaš')).toBe(true);
    expect(isEndingVariant('evro', 'evrov')).toBe(true);
    expect(isEndingVariant('stane', 'stara')).toBe(false);
    expect(isEndingVariant('živjo', 'živim')).toBe(false);
    expect(isEndingVariant('dan', 'danes')).toBe(false);
    expect(isEndingVariant('kava', 'kava')).toBe(false);
  });

  it('Eno kavo: blanks kavo with kava/kave/kavi-style distractors', () => {
    const c = gapCandidates(SENTENCE_BY_ID.eno_kavo);
    const kavo = c.find((x) => x.word === 'kavo')!;
    expect(kavo.wrong).toContain('kava');
    expect(kavo.wrong.length).toBeGreaterThanOrEqual(2);
    expect(kavo.wrong).not.toContain('kavo');
  });

  it('never offers the other accepted form (rad / rada imam kavo)', () => {
    for (const x of gapCandidates(SENTENCE_BY_ID.rad_imam_kavo)) expect(x.wrong.map((w) => w.toLowerCase())).not.toContain(x.word === 'Rad' ? 'rada' : '__');
  });

  it('every sentence that can gap makes valid exercises, across many seeds', () => {
    let gaps = 0;
    let gap2s = 0;
    for (const s of SENTENCES)
      for (const [type, blanks] of [['gap', 1], ['gap2', 2]] as const) {
        if (!canGap(s, blanks)) continue;
        for (let seed = 1; seed <= 12; seed++) {
          const e = resolveSpec({ type, sentence: s.id }, null, seeded(seed * 97 + s.id.length));
          expect(e, `${type} ${s.id}`).not.toBeNull();
          expectValidGap(e as Gap);
        }
        if (blanks === 1) gaps++;
        else gap2s++;
      }
    // enough sentences to feed every unit
    expect(gaps).toBeGreaterThan(30);
    expect(gap2s).toBeGreaterThan(10);
  });

  it('no blanks where another option would also be right', () => {
    // dropped pronoun: "Imaš ključ" is as correct as "Imam ključ", so the verb is never blanked
    expect(gapCandidates(SENTENCE_BY_ID.imam_kljuc).map((c) => c.word)).not.toContain('Imam');
    // with a subject in front, the verb's person is pinned down
    expect(gapCandidates(SENTENCE_BY_ID.nika_ima_rada_sladoled).map((c) => c.word)).toContain('ima');
    // adverbs ("Zelo dobro / dobra, hvala") are skipped
    expect(gapCandidates(SENTENCE_BY_ID.zelo_dobro).map((c) => c.word)).not.toContain('dobro');
    // a filling that is another sentence of the course is never a distractor
    for (const c of gapCandidates(SENTENCE_BY_ID.govoris_anglesko)) expect(c.wrong).not.toContain('Govorite');
  });

  it('a sentence without near-forms gives no gap (null, not a broken exercise)', () => {
    expect(canGap(SENTENCE_BY_ID.kako_si, 1)).toBe(false);
    expect(resolveSpec({ type: 'gap', sentence: 'kako_si' }, null, seeded(3))).toBeNull();
  });

  it('two blanks: options are pairs with exactly the right pair once', () => {
    const e = resolveSpec({ type: 'gap2', sentence: 'kava_je_dobra', gaps: ['Kava', 'dobra'] }, null, seeded(5)) as Gap;
    expect(e.kind).toBe('gap2');
    expect(e.parts).toEqual(['', ' je ', '.']);
    expectValidGap(e);
  });

  it('authored distractors are used as given', () => {
    const e = resolveSpec({ type: 'gap', sentence: 'eno_kavo', gap: 'kavo', wrong: ['kava', 'kave'] }, null, seeded(9)) as Gap;
    expect(e.options.map((o) => o.label).sort()).toEqual(['kava', 'kave', 'kavo']);
    expect(e.parts).toEqual(['Eno ', ', prosim.']);
  });

  it('lessons get gaps generated: both kinds appear across the course, at most one of each per lesson', () => {
    const kinds = new Set<string>();
    for (const l of ALL_LESSONS) {
      const ex = buildLesson(l, { rng: seeded(11), audio: false });
      const gaps = ex.filter(isGap);
      expect(gaps.filter((e) => e.kind === 'gap').length, l.id).toBeLessThanOrEqual(1 + l.exercises.filter((s) => s.type === 'gap').length);
      expect(gaps.filter((e) => e.kind === 'gap2').length, l.id).toBeLessThanOrEqual(1 + l.exercises.filter((s) => s.type === 'gap2').length);
      gaps.forEach(expectValidGap);
      gaps.forEach((e) => kinds.add(e.kind));
      // a generated gap comes after the lesson has met its sentence
      for (const g of gaps) {
        const first = ex.findIndex((e) => !isGap(e) && 'words' in e && e.words.some((w) => g.words.includes(w)));
        if (first !== -1) expect(ex.indexOf(g), l.id).toBeGreaterThan(first);
      }
    }
    expect([...kinds].sort()).toEqual(['gap', 'gap2']);
  });

  it('practice sessions include a gap when a due word has a gap sentence', () => {
    const e = buildPractice(['kava', 'kruh', 'voda', 'caj', 'mleko'], { rng: seeded(4), audio: false });
    const gaps = e.filter(isGap);
    expect(gaps.length).toBe(1);
    gaps.forEach(expectValidGap);
  });
});
