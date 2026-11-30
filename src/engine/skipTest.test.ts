import { describe, expect, it } from 'vitest';
import { SKIP_AHEAD, SKIP_LEN, buildSkipTest, knownByLesson, specWords } from './build';
import { buildMap, currentLessonId, jumpTarget, skipPlan } from './progress';
import { LESSON_BY_ID, UNITS } from '../content/units';
import type { Exercise } from './types';

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

const done = (ids: string[], extra: Record<string, unknown> = {}) => Object.fromEntries(ids.map((id) => [id, { perfect: false, ...extra }]));
const unitLessons = (uid: string) => UNITS.find((u) => u.id === uid)!.lessons.map((l) => l.id);
const real = (ex: Exercise[]) => ex.filter((e) => e.kind !== 'say');

describe('skip test: which unit, which lessons', () => {
  it('offers the first fully locked unit', () => {
    expect(jumpTarget({ lessons: {}, claimedChests: [] })?.id).toBe('u2');
    expect(jumpTarget({ lessons: done(['u1l1', 'u1l2']), claimedChests: [] })?.id).toBe('u2');
    // u1 finished (review not needed): u2l1 is open, so u3 is next
    expect(jumpTarget({ lessons: done(unitLessons('u1').filter((id) => id !== 'u1-review')), claimedChests: [] })?.id).toBe('u3');
  });

  it('plans every unrecorded lesson before the unit, reviews too, and the chests behind them', () => {
    const r = { lessons: done(['u1l1', 'u1l2', 'u1l3']), claimedChests: ['chest-u1-3'] };
    expect(skipPlan(r, 'u3')).toBeNull(); // not the unit on offer
    const plan = skipPlan(r, 'u2')!;
    expect(plan.lessonIds).toEqual(['u1l4', 'u1l5', 'u1l6', 'u1-review']);
    expect(plan.chestIds).toEqual(['chest-u1-7']); // chest-u1-3 sits behind a played lesson (and is claimed)
    const fresh = skipPlan({ lessons: {}, claimedChests: [] }, 'u2')!;
    expect(fresh.chestIds).toEqual(['chest-u1-3', 'chest-u1-7']);
  });

  it('skipped lessons count as finished: the map shows them done and opens the jumped-to unit', () => {
    const plan = skipPlan({ lessons: {}, claimedChests: [] }, 'u2')!;
    const r = { lessons: done(plan.lessonIds, { skipped: true }), claimedChests: plan.chestIds };
    const map = buildMap(r);
    const u1 = map[0].nodes.filter((n) => n.kind === 'lesson');
    expect(u1.every((n) => n.kind === 'lesson' && n.status === 'done' && n.skipped)).toBe(true);
    expect(map[0].nodes.filter((n) => n.kind === 'chest').every((n) => n.kind === 'chest' && n.status === 'claimed')).toBe(true);
    expect(map[1].unlocked).toBe(true);
    expect(map[1].nodes[0]).toMatchObject({ id: 'u2l1', status: 'current', frontier: true });
    expect(map[2].unlocked).toBe(false);
    expect(currentLessonId(r)).toBe('u2l1');
    // the next offer moves on
    expect(jumpTarget(r)?.id).toBe('u3');
    // stories after skipped lessons open
    expect(map[0].nodes.filter((n) => n.kind === 'story').every((n) => n.kind === 'story' && n.status === 'open')).toBe(true);
  });

  it('a skip in the middle of the course keeps the "furthest finished lesson" rule', () => {
    // played up to u2l2, then jumped to u3: the rest of u2 is skipped, u3l1 is the frontier
    const played = [...unitLessons('u1'), 'u2l1', 'u2l2'];
    const plan = skipPlan({ lessons: done(played), claimedChests: [] }, 'u3')!;
    expect(plan.lessonIds).toEqual(unitLessons('u2').filter((id) => !played.includes(id)));
    const r = { lessons: { ...done(played), ...done(plan.lessonIds, { skipped: true }) }, claimedChests: [] };
    expect(currentLessonId(r)).toBe('u3l1');
    // playing a skipped lesson later never re-locks anything
    expect(buildMap({ ...r, lessons: { ...r.lessons, u2l3: { perfect: true } } })[2].nodes[0]).toMatchObject({ id: 'u3l1', status: 'current' });
  });

  it('old saves (no flag) work: a record without `skipped` is a played lesson', () => {
    const r = { lessons: { u1l1: { perfect: true } }, claimedChests: [] };
    expect(buildMap(r)[0].nodes[0]).toMatchObject({ status: 'perfect', skipped: false });
  });
});

describe('skip test builder', () => {
  const cases = UNITS.slice(1)
    .filter((u) => u.lessons.length)
    .map((u) => ({ target: u, skipped: UNITS.slice(0, UNITS.indexOf(u)).flatMap((x) => x.lessons) }));
  // also a short skip: only the end of the previous unit
  cases.push({ target: UNITS[2], skipped: [LESSON_BY_ID.u2l5, LESSON_BY_ID['u2-review']] });

  for (const audio of [true, false])
    it(`builds ${SKIP_LEN} exercises + 3 pep cards, no teach/speak (audio ${audio ? 'on' : 'off'})`, () => {
      for (const { target, skipped } of cases)
        for (let seed = 1; seed <= 3; seed++) {
          const ex = buildSkipTest(target, skipped, { rng: seeded(seed * 31), audio });
          const ctx = `${target.id} (${skipped.length} skipped) seed ${seed}: ${ex.map((e) => e.kind).join(',')}`;
          expect(real(ex).length, ctx).toBeGreaterThanOrEqual(SKIP_LEN - 1);
          expect(real(ex).length, ctx).toBeLessThanOrEqual(SKIP_LEN);
          expect(ex.some((e) => e.kind === 'teach' || e.kind === 'speak'), ctx).toBe(false);
          expect(new Set(ex.map((e) => e.key)).size, ctx).toBe(ex.length);
          if (!audio) expect(ex.some((e) => e.kind === 'listen' || e.kind === 'matchAudio' || ('audioOnly' in e && e.audioOnly)), ctx).toBe(false);
          // pep cards at roughly 25 / 50 / 75 %, never first or last
          const peps = ex.map((e, i) => [e, i] as const).filter(([e]) => e.kind === 'say');
          expect(peps.length, ctx).toBe(3);
          peps.forEach(([, i], k) => {
            const before = real(ex.slice(0, i)).length;
            expect(Math.abs(before / real(ex).length - (k + 1) / 4), ctx).toBeLessThan(0.1);
          });
          expect(ex[0].kind).not.toBe('say');
          expect(ex.at(-1)!.kind).not.toBe('say');
        }
    });

  it('mixes kinds, including the new ones (gap, number, audio match)', () => {
    const kinds = new Set<string>();
    for (const { target, skipped } of cases) {
      const ex = real(buildSkipTest(target, skipped, { rng: seeded(11), audio: true }));
      expect(new Set(ex.map((e) => e.kind)).size, target.id).toBeGreaterThanOrEqual(4);
      ex.forEach((e) => kinds.add(e.kind));
    }
    for (const k of ['tiles', 'type', 'choice', 'gap', 'number', 'matchAudio', 'listen', 'dialogue']) expect(kinds, k).toContain(k);
    // gap2 shows up across seeds
    const g2 = Array.from({ length: 12 }, (_, i) => buildSkipTest(UNITS[3], UNITS.slice(0, 3).flatMap((u) => u.lessons), { rng: seeded(i + 1) })).some((ex) => ex.some((e) => e.kind === 'gap2'));
    expect(g2).toBe(true);
  });

  it('tests what is skipped, plus a peek at the unit you jump to', () => {
    for (const { target, skipped } of cases) {
      const known = new Set(skipped.flatMap((l) => [...knownByLesson(l.id), ...l.exercises.flatMap(specWords)]));
      const aheadWords = new Set(target.lessons.slice(0, 2).flatMap((l) => l.newWords));
      const ex = real(buildSkipTest(target, skipped, { rng: seeded(5) }));
      const peek = ex.filter((e) => e.words.length && e.words.every((id) => aheadWords.has(id) && !known.has(id)));
      // (a short skip, one lesson left, tops up from the unit ahead)
      if (skipped.filter((l) => !l.review).length >= 3) expect(peek.length, target.id).toBeLessThanOrEqual(SKIP_AHEAD);
      const stray = ex.filter((e) => !peek.includes(e)).flatMap((e) => e.words).filter((id) => !known.has(id));
      expect(stray, target.id).toEqual([]);
    }
  });

  it('spreads the core over the skipped lessons', () => {
    const skipped = UNITS.slice(0, 4).flatMap((u) => u.lessons);
    const ex = real(buildSkipTest(UNITS[4], skipped, { rng: seeded(9) }));
    const unitsHit = new Set(ex.flatMap((e) => e.words).map((id) => UNITS.findIndex((u) => u.lessons.some((l) => l.newWords.includes(id)))));
    expect([0, 1, 2, 3].filter((i) => unitsHit.has(i)).length).toBeGreaterThanOrEqual(3);
  });
});
