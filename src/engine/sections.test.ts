import { describe, expect, it } from 'vitest';
import { sectionProgress } from './sections';
import { SECTIONS } from '../content/sections';
import { UNITS } from '../content/units';
import type { Unit } from '../content/types';

const rec = { completions: 1, bestAccuracy: 1, perfect: true, lastAt: '2026-11-30' };
const s1Lessons = UNITS.filter((u) => (u.section ?? 1) === 1).flatMap((u) => u.lessons.map((l) => l.id));

describe('section progress', () => {
  it('a new learner is at the start of section 1; section 2 (has units) is next, later ones are the trail ahead', () => {
    const p = sectionProgress({});
    expect(p.map((x) => x.state)).toEqual(['current', 'next', 'ahead', 'ahead']);
    expect(p[0]).toMatchObject({ done: 0, fraction: 0, unitsDone: 0 });
    expect(p[0].total).toBe(s1Lessons.length);
    const s2Lessons = UNITS.filter((u) => u.section === 2).flatMap((u) => u.lessons).length;
    expect(p[1]).toMatchObject({ total: s2Lessons, fraction: 0 });
    expect(p[2]).toMatchObject({ total: 0, fraction: 0 });
  });

  it('counts finished lessons (unit reviews too) and finished units', () => {
    const u1 = UNITS[0].lessons.map((l) => l.id);
    const p = sectionProgress(Object.fromEntries([...u1, UNITS[1].lessons[0].id].map((id) => [id, rec])));
    expect(p[0].done).toBe(u1.length + 1);
    expect(p[0].unitsDone).toBe(1);
    expect(p[0].fraction).toBeCloseTo((u1.length + 1) / s1Lessons.length);
    expect(p[0].state).toBe('current');
  });

  it('skipped lessons count as finished', () => {
    const p = sectionProgress({ [s1Lessons[0]]: { ...rec, skipped: true } });
    expect(p[0].done).toBe(1);
  });

  it('a finished section is done at 100 % and the next one with lessons becomes current', () => {
    const all = Object.fromEntries(s1Lessons.map((id) => [id, rec]));
    expect(sectionProgress(all)[0]).toMatchObject({ state: 'done', fraction: 1 });
    // with a made-up section-2 unit, it takes over as current; section 3 waits as next
    const fake = (id: string, section: number): Unit => ({ ...UNITS[0], id, section, lessons: UNITS[0].lessons.map((l) => ({ ...l, id: `${id}-${l.id}` })) });
    const units = [...UNITS, fake('x2', 2), fake('x3', 3)];
    expect(sectionProgress(all, SECTIONS, units).map((x) => x.state)).toEqual(['done', 'current', 'next', 'ahead']);
    expect(sectionProgress({}, SECTIONS, units).map((x) => x.state)).toEqual(['current', 'next', 'next', 'ahead']);
  });

  it('ignores records of lessons that no longer exist', () => {
    expect(sectionProgress({ gone: rec })[0].done).toBe(0);
  });

  it('every section has a short "I can" line in Slovenian and English, unverified', () => {
    expect(SECTIONS).toHaveLength(4);
    for (const s of SECTIONS) {
      expect(s.ican.sl.length).toBeLessThan(45);
      expect(s.ican.en).toMatch(/^I can /);
      expect(s.ican.verified).toBe(false);
    }
  });
});
