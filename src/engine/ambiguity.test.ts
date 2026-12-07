import { describe, expect, it } from 'vitest';
import { buildLesson, buildPractice, isSloveneForm, meaningClash, resolveSpec, seededRng } from './build';
import { ALL_LESSONS, UNITS } from '../content/units';
import { VOCAB, VOCAB_BY_ID } from '../content/vocab';
import { SENTENCE_BY_ID } from '../content/sentences';
import { checkAnswer, checkTiles, normalize } from '../lib/answer';
import type { Exercise } from './types';

const meanings = (id: string) => [VOCAB_BY_ID[id].en, ...(VOCAB_BY_ID[id].enAlts ?? [])].map(normalize);
const bySl = (sl: string) => VOCAB.find((w) => w.sl === sl);
// old words a learner may be reviewing, chosen because their meanings overlap
const REVIEW = ['zivjo', 'zdravo', 'dober_dan', 'adijo', 'nasvidenje', 'kako_si', 'kako_ste', 'moj', 'moja', 'dva', 'dve'];

function allBuilt(): Exercise[] {
  const out: Exercise[] = [];
  for (const l of ALL_LESSONS) for (let s = 0; s < 6; s++) out.push(...buildLesson(l, { rng: seededRng(l.id + s), review: REVIEW, round: s % 4 }));
  for (let s = 0; s < 10; s++) out.push(...buildPractice(REVIEW, { rng: seededRng('p' + s) }));
  return out;
}

describe('no exercise has a second right answer', () => {
  const built = allBuilt();
  it('word choices: no wrong option is also a right answer', () => {
    for (const e of built) {
      if (e.kind !== 'choice' || !e.options.every((o) => o.gloss)) continue;
      const right = e.options.find((o) => o.id === e.answerId)!;
      const rw = bySl(right.label) ?? bySl(right.gloss!);
      for (const o of e.options) {
        if (o.id === e.answerId) continue;
        const ow = bySl(o.label) ?? bySl(o.gloss!);
        if (rw && ow) expect(meaningClash(rw, ow), `${e.prompt}: ${right.label} vs ${o.label}`).toBe(false);
      }
    }
  });
  it('match pairs never pair ambiguously (živjo=hi vs zdravo=hello)', () => {
    for (const e of built) {
      if (e.kind !== 'match' && e.kind !== 'matchAudio') continue;
      for (const p of e.pairs) for (const q of e.pairs) if (p.id !== q.id) expect(meanings(p.id), `${p.sl} / ${q.sl}`).not.toContain(normalize(q.en));
    }
  });
});

describe('typed answers accept every word with that meaning', () => {
  const typeWord = (id: string) => resolveSpec({ type: 'type', word: id, dir: 'en-sl' }, null, seededRng('t')) as Extract<Exercise, { kind: 'type' }>;
  it.each([
    ['kako_si', 'kako ste'],
    ['od_kod_si', 'od kod ste'],
    ['dva', 'dve'],
    ['moj', 'moja'],
    ['zivjo', 'zdravo'],
  ])('%s also accepts "%s"', (id, other) => {
    expect(checkAnswer(other, typeWord(id).accepted).ok).toBe(true);
  });
  it('still rejects a different meaning', () => {
    expect(checkAnswer('nasvidenje', typeWord('zivjo').accepted).ok).toBe(false);
  });
});

describe('valid sentence variants are accepted', () => {
  it.each([
    ['jaz_sem_nika', ['Sem', 'Nika']],
    ['govoris_anglesko', ['Govorite', 'angleško']],
    ['kako_si', ['Kako', 'ste']],
    ['imate_banane', ['Imaš', 'banane']],
    ['midva_greva_v_kino', ['Greva', 'v', 'kino']],
  ])('%s accepts %j', (id, words) => {
    const s = SENTENCE_BY_ID[id];
    expect(checkTiles(words, [s.sl, ...(s.slAlts ?? [])]).ok).toBe(true);
  });
});

describe('listening and speaking accept only what was said', () => {
  it('hearing "Kako si?" does not accept "Kako ste?", but spelling variants still pass', () => {
    const hear = resolveSpec({ type: 'dictation', sentence: 'kako_si' }, null, seededRng('d')) as Extract<Exercise, { kind: 'type' }>;
    expect(checkAnswer('Kako ste?', hear.accepted).ok).toBe(false);
    expect(checkAnswer('Kako si?', hear.accepted).ok).toBe(true);
    const tiles = resolveSpec({ type: 'hearTiles', sentence: 'jaz_sem_nika' }, null, seededRng('h')) as Extract<Exercise, { kind: 'tiles' }>;
    expect(checkTiles(['Sem', 'Nika'], tiles.accepted).ok).toBe(false);
    const bye = resolveSpec({ type: 'dictation', sentence: 'hvala_nasvidenje' }, null, seededRng('b')) as Extract<Exercise, { kind: 'type' }>;
    expect(checkAnswer('Hvala, na svidenje!', bye.accepted).ok).toBe(true);
  });
});

describe('no untaught words to produce', () => {
  it('every "write/build it in Slovenian" sentence uses only words (or forms of words) taught by then', () => {
    const known: string[] = [];
    // a form of a taught word counts: kavo from kava, Mariboru from a name, evrov from evro
    const formOfKnown = (t: string) =>
      known.some((k) => {
        const stem = k.replace(/[aeiou]$/, '');
        return stem.length >= 2 && t.startsWith(stem) && t.length - stem.length <= 3;
      });
    const problems: string[] = [];
    for (const u of UNITS)
      for (const l of u.lessons) {
        for (const id of l.newWords) {
          const w = VOCAB_BY_ID[id];
          if (w) for (const f of [w.sl, ...(w.slAlts ?? [])]) known.push(...normalize(f).split(' '));
        }
        for (const e of l.exercises) {
          if (!((e.type === 'tiles' || e.type === 'type') && e.dir === 'en-sl' && e.sentence)) continue;
          const s = SENTENCE_BY_ID[e.sentence];
          const raw = s.sl.split(/\s+/);
          const missing = normalize(s.sl)
            .split(' ')
            .filter((t, i) => !known.includes(t) && !formOfKnown(t) && !/^\d+$/.test(t) && !/^[A-ZČŠŽ]/.test(raw[i] ?? ''));
          if (missing.length) problems.push(`${l.id} "${s.sl}": ${missing.join(', ')}`);
        }
      }
    expect(problems).toEqual([]);
  });
  it('"lahko" in "Lahko plačam" is taught as its own phrase, not left to "lahko noč"', () => {
    const u2l5 = ALL_LESSONS.find((l) => l.id === 'u2l5')!;
    const at = (pred: (e: (typeof u2l5.exercises)[number]) => boolean) => u2l5.exercises.findIndex(pred);
    expect(at((e) => e.type === 'teach' && e.word === 'lahko_placam')).toBeLessThan(at((e) => e.type === 'tiles' && e.sentence === 'kartica'));
  });
});

describe('isSloveneForm', () => {
  it('knows course forms and regular noun forms, not typos', () => {
    for (const w of ['kava', 'kavo', 'kave', 'evra', 'dve', 'moja', 'stiri']) expect(isSloveneForm(w), w).toBe(true);
    for (const w of ['nasvidenja', 'prossim', 'hvalla']) expect(isSloveneForm(w), w).toBe(false);
  });
  it('rejects the case mistake from Unit 2 in the real checker', () => {
    expect(checkAnswer('Eno kava, prosim', ['Eno kavo, prosim.'], { isWord: isSloveneForm }).ok).toBe(false);
    expect(checkAnswer('Eno kavo, prossim', ['Eno kavo, prosim.'], { isWord: isSloveneForm }).ok).toBe(true);
  });
});
