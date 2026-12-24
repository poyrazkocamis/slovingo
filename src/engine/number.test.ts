import { describe, expect, it } from 'vitest';
import { buildLesson, buildPractice, knownByLesson, resolveSpec } from './build';
import { ALL_LESSONS } from '../content/units';
import { VOCAB, VOCAB_BY_ID } from '../content/vocab';
import { SENTENCES } from '../content/sentences';
import { NUMBER_VALUES, allPricePhrases, digitItem, isPriceable, priceItem, priceText } from '../content/numbers';
import { checkAnswer } from '../lib/answer';
import type { Exercise } from './types';

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

type Num = Extract<Exercise, { kind: 'number' }>;
const isNum = (e: Exercise): e is Num => e.kind === 'number';
const lesson = (id: string) => ALL_LESSONS.find((l) => l.id === id)!;

describe('number data', () => {
  it('covers every number word in the vocabulary (except dve, the f/n two)', () => {
    const nums = VOCAB.filter((w) => w.pos === 'num' && w.id !== 'dve').map((w) => w.id);
    expect(Object.keys(NUMBER_VALUES).sort()).toEqual(nums.sort());
  });

  it('digits accept the word, its alternatives and the other gender forms of one and two', () => {
    expect(digitItem(7)!.accepted).toEqual(['sedem']);
    expect(digitItem(1)!.accepted).toEqual(['ena', 'en', 'eno']);
    expect(digitItem(2)!.accepted).toEqual(['dva', 'dve']);
    expect(digitItem(100)!.display).toBe('100');
    expect(digitItem(13)).toBeNull(); // not taught: no invented number words
    expect(digitItem(21)).toBeNull();
  });

  it('prices use only the taught forms: en evro, dva evra, … evrov from five up', () => {
    expect(priceText(1)).toBe('en evro');
    expect(priceText(2)).toBe('dva evra');
    expect(priceText(5)).toBe('pet evrov');
    expect(priceText(12)).toBe('dvanajst evrov');
    expect(priceText(100)).toBe('sto evrov');
    // 3 and 4 take "evre", which the course doesn't teach
    expect(priceText(3)).toBeNull();
    expect(priceText(4)).toBeNull();
    expect(isPriceable(3)).toBe(false);
    expect(priceItem(5)).toMatchObject({ display: '5 €', accepted: ['pet evrov'], en: 'five euros', words: ['pet', 'evro'] });
    expect(priceItem(1)!.en).toBe('one euro');
  });

  it('every price phrase matches the course sentences that use it', () => {
    const phrases = allPricePhrases();
    expect(phrases).toHaveLength(15); // 17 numbers minus 3 and 4
    for (const p of ['en evro', 'dva evra', 'pet evrov', 'dvanajst evrov', 'petnajst evrov', 'deset evrov', 'trideset evrov', 'petdeset evrov', 'sto evrov'])
      expect(SENTENCES.some((s) => s.sl.toLowerCase().includes(p)), p).toBe(true);
  });
});

describe('accepted answers', () => {
  const ex = (n: number, price = false) => resolveSpec({ type: 'number', n, price }, null, seeded(1)) as Num;

  it('accepts the answer ignoring case and punctuation', () => {
    expect(checkAnswer('Pet evrov.', ex(5, true).accepted)).toEqual({ ok: true, exact: true });
    expect(checkAnswer('  SEDEM ', ex(7).accepted)).toEqual({ ok: true, exact: true });
  });

  it('accepts missing accents with the accents note', () => {
    expect(checkAnswer('stiri', ex(4).accepted)).toEqual({ ok: true, exact: false, note: 'accents', expected: 'štiri' });
    expect(checkAnswer('sest evrov', ex(6, true).accepted)).toMatchObject({ ok: true, note: 'accents', expected: 'šest evrov' });
  });

  it('accepts en / dve, rejects wrong numbers and wrong price forms', () => {
    expect(checkAnswer('en', ex(1).accepted).ok).toBe(true);
    expect(checkAnswer('dve', ex(2).accepted).ok).toBe(true);
    expect(checkAnswer('tri', ex(2).accepted).ok).toBe(false);
    expect(checkAnswer('dva evrov', ex(2, true).accepted).ok).toBe(false);
    expect(checkAnswer('pet evra', ex(5, true).accepted).ok).toBe(false);
    expect(checkAnswer('pet', ex(5, true).accepted).ok).toBe(false);
  });

  it('resolves to the exercise the screen needs', () => {
    expect(ex(50, true)).toMatchObject({ kind: 'number', title: 'Write it in Slovenian', display: '50 €', price: true, accepted: ['petdeset evrov'] });
    expect(resolveSpec({ type: 'number', n: 3, price: true }, null, seeded(1))).toBeNull();
  });
});

describe('generated in lessons and practice', () => {
  const numsIn = (id: string, seed: number) => buildLesson(lesson(id), { rng: seeded(seed), audio: false }).filter(isNum);

  it('number lessons get a digit on one of their new numbers', () => {
    for (const [id, news] of [['u2l1', [1, 2, 3, 4, 5]], ['u2l2', [6, 7, 8, 9, 10]], ['u7l1', [11, 12, 15, 20]], ['u8l4', [30, 50, 100]]] as const)
      for (let seed = 1; seed <= 12; seed++) {
        const digits = numsIn(id, seed).filter((e) => !e.price);
        expect(digits, id).toHaveLength(1);
        expect(news, id).toContain(Number(digits[0].display));
      }
  });

  it('prices only once "evro" has been taught', () => {
    for (let seed = 1; seed <= 12; seed++) {
      expect(numsIn('u2l1', seed).some((e) => e.price)).toBe(false);
      expect(numsIn('u2l2', seed).some((e) => e.price)).toBe(false);
      // u2l5 teaches evro: its authored price is dva evra (the dual tip)
      expect(numsIn('u2l5', seed).filter((e) => e.price).map((e) => e.accepted[0])).toEqual(['dva evra']);
      const u7 = numsIn('u7l1', seed).filter((e) => e.price);
      expect(u7).toHaveLength(1);
      expect(['enajst evrov', 'dvanajst evrov', 'petnajst evrov', 'dvajset evrov']).toContain(u7[0].accepted[0]);
      // u8l4 authored 50 €
      expect(numsIn('u8l4', seed).filter((e) => e.price).map((e) => e.display)).toEqual(['50 €']);
    }
  });

  it('every generated number uses words the learner has met by then, after their intro cards', () => {
    for (const l of ALL_LESSONS) {
      const known = knownByLesson(l.id);
      const ex = buildLesson(l, { rng: seeded(3), audio: false });
      ex.forEach((e, i) => {
        if (!isNum(e)) return;
        for (const w of e.words) {
          expect(known.has(w), `${l.id} ${w}`).toBe(true);
          const teachAt = ex.findIndex((x) => x.kind === 'teach' && x.word.id === w);
          expect(teachAt, `${l.id} ${w}`).toBeLessThan(i);
        }
      });
    }
  });

  it('lessons without numbers or prices get none', () => {
    for (const id of ['u1l1', 'u2l3', 'u2l4', 'u8l1'])
      for (let seed = 1; seed <= 5; seed++) expect(numsIn(id, seed), id).toHaveLength(0);
  });

  it('practice adds one when a number word is due (a price only with evro)', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const plain = buildPractice(['kava', 'sedem', 'kruh'], { rng: seeded(seed), audio: false }).filter(isNum);
      expect(plain).toHaveLength(1);
      expect(plain[0]).toMatchObject({ display: '7', price: false });
      const priced = buildPractice(['evro', 'tri', 'stane'], { rng: seeded(seed), audio: false }).filter(isNum);
      expect(priced).toHaveLength(1);
      expect(priced[0].price).toBe(false); // 3 can't be a price
      expect(buildPractice(['kava', 'kruh', 'voda'], { rng: seeded(seed), audio: false }).some(isNum)).toBe(false);
    }
    const prices = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) buildPractice(['evro', 'pet'], { rng: seeded(seed) }).filter(isNum).forEach((e) => prices.add(e.display));
    expect([...prices].sort()).toEqual(['5', '5 €']);
  });

  it('number words in the vocab are all reachable from some lesson', () => {
    const taught = new Set(ALL_LESSONS.flatMap((l) => l.newWords));
    for (const id of Object.keys(NUMBER_VALUES)) expect(taught.has(id) && !!VOCAB_BY_ID[id], id).toBe(true);
  });
});
