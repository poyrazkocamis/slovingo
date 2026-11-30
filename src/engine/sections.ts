import { UNITS } from '../content/units';
import { SECTIONS, type Section } from '../content/sections';
import type { Unit } from '../content/types';

/**
 * Sections page (#/sections): how far along each CEFR section is.
 * - `done`: every lesson in it finished (played or skipped)
 * - `current`: the first section that isn't done and has lessons
 * - `next`: has lessons, but an earlier section isn't finished yet
 * - `ahead`: no units written yet (the trail ahead)
 */
export type SectionState = 'done' | 'current' | 'next' | 'ahead';

export interface SectionProgress {
  section: Section;
  units: Unit[];
  /** lessons in the section's units, unit reviews included */
  total: number;
  /** lessons with a record (played or skipped by a unit test) */
  done: number;
  /** 0..1 */
  fraction: number;
  unitsDone: number;
  state: SectionState;
}

type Records = Record<string, unknown>;

const unitDone = (u: Unit, lessons: Records) => u.lessons.length > 0 && u.lessons.every((l) => !!lessons[l.id]);

export function sectionProgress(lessons: Records, sections: Section[] = SECTIONS, units: Unit[] = UNITS): SectionProgress[] {
  let currentTaken = false;
  return sections.map((section) => {
    const mine = units.filter((u) => (u.section ?? 1) === section.index);
    const ids = mine.flatMap((u) => u.lessons.map((l) => l.id));
    const done = ids.filter((id) => !!lessons[id]).length;
    const total = ids.length;
    let state: SectionState;
    if (total === 0) state = 'ahead';
    else if (done === total) state = 'done';
    else if (!currentTaken) {
      state = 'current';
      currentTaken = true;
    } else state = 'next';
    return { section, units: mine, total, done, fraction: total ? done / total : 0, unitsDone: mine.filter((u) => unitDone(u, lessons)).length, state };
  });
}
