import { describe, expect, it } from 'vitest';
import { buildRefresh, buildWeakSpot, findWeakSpot, grammarConcepts, REFRESH_LEN, seededRng, tipExample, WEAK_KEYS, WEAK_LEN } from './build';
import type { Exercise } from './types';
import { ALL_LESSONS, UNITS } from '../content/units';
import { TIP_BY_ID } from '../content/tips';
import { newCard, review, weakestConcept, type SrsCard } from '../lib/srs';

const NOW = new Date('2026-11-30T10:00:00');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000);

/** A save that has finished the first `n` units: every word reviewed once, `old` days ago. */
function saveAfter(units: number, old = 2) {
  const lessons: Record<string, { completions: number }> = {};
  const srs: Record<string, SrsCard> = {};
  for (const u of UNITS.slice(0, units))
    for (const l of u.lessons) {
      lessons[l.id] = { completions: 1 };
      for (const w of l.newWords) srs[w] ??= review(newCard(daysAgo(old)), 'good', daysAgo(old));
    }
  return { lessons, srs };
}

/** What an exercise asks, without the per-build key. */
const sig = (e: Exercise) => JSON.stringify({ ...e, key: undefined });

describe('seededRng', () => {
  it('same seed, same sequence; another seed, another one', () => {
    const a = seededRng('x');
    const b = seededRng('x');
    const c = seededRng('y');
    const sa = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(sa);
    expect(Array.from({ length: 5 }, c)).not.toEqual(sa);
    sa.forEach((v) => expect(v >= 0 && v < 1).toBe(true));
  });
});

describe('Daily refresh', () => {
  const { lessons, srs } = saveAfter(3);
  const learned = Object.keys(srs);
  const done = Object.keys(lessons);

  it('the same day always gives the same set', () => {
    const a = buildRefresh('2026-11-30', learned, done).map(sig);
    const b = buildRefresh('2026-11-30', [...learned].reverse(), done).map(sig);
    expect(a).toHaveLength(REFRESH_LEN);
    expect(b).toEqual(a);
  });

  it('another day gives another set', () => {
    const a = buildRefresh('2026-11-30', learned, done).map(sig);
    for (const day of ['2026-12-01', '2026-11-29', '2027-01-15']) expect(buildRefresh(day, learned, done).map(sig)).not.toEqual(a);
  });

  it('mixes kinds, including the newer gap / gap2 / number / audio match', () => {
    const kinds = new Set<string>();
    for (let d = 1; d <= 10; d++) buildRefresh(`2026-12-${String(d).padStart(2, '0')}`, learned, done).forEach((e) => kinds.add(e.kind));
    for (const k of ['gap', 'gap2', 'number', 'matchAudio', 'tiles', 'type', 'choice']) expect(kinds.has(k), k).toBe(true);
    const one = buildRefresh('2026-11-30', learned, done);
    expect(new Set(one.map((e) => e.kind)).size).toBeGreaterThanOrEqual(5);
  });

  it('only practises learned words, never teaches, never asks to speak', () => {
    const set = new Set(learned);
    for (let d = 1; d <= 6; d++) {
      const exs = buildRefresh(`2026-12-0${d}`, learned, done);
      for (const e of exs) {
        expect(e.kind).not.toBe('teach');
        expect(e.kind).not.toBe('speak');
        for (const w of e.words) expect(set.has(w), `${e.kind}: ${w}`).toBe(true);
      }
    }
  });

  it('audio off: no listening-only exercises, the match is by text', () => {
    const exs = buildRefresh('2026-11-30', learned, done, { audio: false });
    expect(exs.some((e) => e.kind === 'listen' || e.kind === 'matchAudio' || ('audioOnly' in e && e.audioOnly))).toBe(false);
    expect(exs.some((e) => e.kind === 'match')).toBe(true);
  });

  it('works with just the first unit done', () => {
    const s = saveAfter(1);
    const exs = buildRefresh('2026-11-30', Object.keys(s.srs), Object.keys(s.lessons));
    expect(exs.length).toBeGreaterThanOrEqual(10);
  });
});

describe('Weak spot', () => {
  it('every grammar concept is a grammar tip with lessons and words; info pages are left out', () => {
    const cs = grammarConcepts();
    expect(cs.length).toBeGreaterThan(10);
    for (const c of cs) {
      expect(TIP_BY_ID[c.tipId].kind).not.toBe('info');
      expect(c.lessonIds.length).toBeGreaterThan(0);
      expect(ALL_LESSONS.find((l) => l.id === c.lessonIds[0])?.tip).toBe(c.tipId);
    }
  });

  it('weakestConcept picks the concept with the lowest average strength', () => {
    const fresh = review(newCard(daysAgo(0.1)), 'good', daysAgo(0.1));
    const stale = review(newCard(daysAgo(20)), 'good', daysAgo(20));
    const cards: Record<string, SrsCard> = { a: fresh, b: fresh, c: fresh, d: fresh, e: stale, f: stale, g: stale, h: fresh };
    const concepts = [
      { tipId: 'one', words: ['a', 'b', 'c', 'd'] },
      { tipId: 'two', words: ['e', 'f', 'g', 'h'] },
      { tipId: 'few', words: ['e', 'f'] }, // weakest, but too few learned words to judge
    ];
    const w = weakestConcept(cards, concepts, NOW);
    expect(w?.tipId).toBe('two');
    expect(w?.words.slice(0, 3).sort()).toEqual(['e', 'f', 'g']); // weakest words first
    expect(w?.words.at(-1)).toBe('h');
    expect(weakestConcept(cards, concepts, NOW, 5)).toBeNull();
    expect(weakestConcept({}, concepts, NOW)).toBeNull();
  });

  it('findWeakSpot only looks at concepts whose lesson is done, and finds the faded one', () => {
    const { lessons, srs } = saveAfter(2, 1);
    const concepts = grammarConcepts().filter((c) => lessons[c.lessonIds[0]]);
    const target = concepts.find((c) => c.words.length >= 4)!;
    for (const w of target.words) srs[w] = review(newCard(daysAgo(40)), 'good', daysAgo(40));
    const weak = findWeakSpot(srs, lessons, NOW);
    expect(weak?.tipId).toBe(target.tipId);
    expect(weak?.lessonIds).toEqual(target.lessonIds);
    expect(findWeakSpot({}, {}, NOW)).toBeNull();
    // nothing done = nothing to find, even with cards
    expect(findWeakSpot(srs, {}, NOW)).toBeNull();
  });

  it('every grammar tip has an intro example with a highlighted key word', () => {
    for (const c of grammarConcepts()) {
      const ex = tipExample(c.tipId, c.words);
      expect(ex, c.tipId).toBeTruthy();
      expect(ex!.key, `${c.tipId}: ${ex!.sl}`).not.toBeNull();
      const [a, b] = ex!.key!;
      expect(b).toBeGreaterThan(a);
      expect(b - a).toBeLessThan(ex!.sl.length);
    }
  });

  it('hand-picked key words are found in their example', () => {
    for (const [tipId, [sl, key]] of Object.entries(WEAK_KEYS)) {
      const ex = tipExample(tipId)!;
      expect(ex.sl, tipId).toBe(sl);
      expect(ex.sl.slice(...ex.key!).toLowerCase()).toBe(key.toLowerCase());
    }
  });

  it('builds a 10-exercise session from the concept’s own lessons', () => {
    const { lessons, srs } = saveAfter(4);
    for (const c of grammarConcepts().filter((x) => lessons[x.lessonIds[0]])) {
      const weak = weakestConcept(srs, [c], NOW);
      if (!weak) continue;
      const exs = buildWeakSpot(c.lessonIds, weak.words, { rng: seededRng(c.tipId) });
      expect(exs.length, c.tipId).toBeGreaterThanOrEqual(Math.min(WEAK_LEN, 6));
      expect(exs.length).toBeLessThanOrEqual(WEAK_LEN);
      expect(exs.some((e) => e.kind === 'teach' || e.kind === 'speak')).toBe(false);
    }
    const c = grammarConcepts().find((x) => x.tipId === 'gender')!;
    const weak = weakestConcept(srs, [c], NOW)!;
    expect(buildWeakSpot(c.lessonIds, weak.words, { rng: seededRng('g') })).toHaveLength(WEAK_LEN);
  });
});
