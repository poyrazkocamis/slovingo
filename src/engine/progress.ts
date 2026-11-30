import { UNITS } from '../content/units';
import type { Lesson, Unit } from '../content/types';
import { STORIES, type Story } from '../content/stories';
import { PODCASTS, type Podcast } from '../content/podcasts';
import { CALLS, type Call } from '../content/calls';
import { ADVENTURES, type Adventure } from '../content/adventures';

export type NodeStatus = 'locked' | 'current' | 'done' | 'perfect';

export type MapNode =
  | { kind: 'lesson'; id: string; lesson: Lesson; unit: Unit; status: NodeStatus; index: number; frontier?: boolean; legendary?: boolean; skipped?: boolean }
  | { kind: 'chest'; id: string; unit: Unit; status: 'locked' | 'ready' | 'claimed'; tier: 'wood' | 'gold' }
  | { kind: 'planned'; id: string; title: string; unit: Unit }
  | { kind: 'story'; id: string; story: Story; unit: Unit; status: ExtraStatus }
  | { kind: 'podcast'; id: string; podcast: Podcast; unit: Unit; status: ExtraStatus }
  | { kind: 'call'; id: string; call: Call; unit: Unit; status: ExtraStatus }
  | { kind: 'adventure'; id: string; adventure: Adventure; unit: Unit; status: ExtraStatus };

/** Stories, podcasts, calls and adventures open once their lesson is done and never block the trail. */
export type ExtraStatus = 'locked' | 'open' | 'done';

interface Records {
  /** A record means "finished": played, or `skipped` by passing a unit skip test (both open what comes next). */
  lessons: Record<string, { perfect: boolean; legendary?: boolean; skipped?: boolean } | undefined>;
  claimedChests: string[];
}

/** Lays out every unit as a list of map nodes with their lock state. */
export function buildMap(r: Records): { unit: Unit; nodes: MapNode[]; unlocked: boolean }[] {
  // Linear path: a lesson opens when the one before it is done. Progress is measured from the furthest
  // finished lesson, so a lesson added to the course later (behind you) opens without re-locking anything.
  const order = UNITS.flatMap((u) => u.lessons.filter((l) => !l.review));
  let last = -1;
  order.forEach((l, i) => {
    if (r.lessons[l.id]) last = i;
  });
  const frontierId = order.slice(last + 1).find((l) => !r.lessons[l.id])?.id ?? null;
  const reachable = (id: string) => order.findIndex((l) => l.id === id) <= last + 1;
  return UNITS.map((unit) => {
    const nodes: MapNode[] = [];
    unit.lessons.forEach((lesson, i) => {
      const rec = r.lessons[lesson.id];
      let status: NodeStatus;
      if (rec) status = rec.perfect ? 'perfect' : 'done';
      else if (lesson.review) {
        // A unit review opens once the unit's lessons are done, but never blocks the next unit.
        const unitDone = unit.lessons.every((l) => l.review || r.lessons[l.id]);
        status = unitDone ? 'current' : 'locked';
      } else status = reachable(lesson.id) ? 'current' : 'locked';
      nodes.push({ kind: 'lesson', id: lesson.id, lesson, unit, status, index: i, frontier: lesson.id === frontierId, legendary: !!rec?.legendary, skipped: !!rec?.skipped });
      // checkpoint chests: after the 3rd lesson and at the end of the unit
      if (i === 2 || i === unit.lessons.length - 1) {
        const id = `chest-${unit.id}-${i + 1}`;
        const claimed = r.claimedChests.includes(id);
        const ready = !!rec;
        nodes.push({ kind: 'chest', id, unit, status: claimed ? 'claimed' : ready ? 'ready' : 'locked', tier: i === unit.lessons.length - 1 ? 'gold' : 'wood' });
      }
      const extra = (id: string): ExtraStatus => (r.lessons[id] ? 'done' : rec ? 'open' : 'locked');
      for (const story of STORIES) if (story.after === lesson.id) nodes.push({ kind: 'story', id: story.id, story, unit, status: extra(story.id) });
      for (const podcast of PODCASTS) if (podcast.after === lesson.id) nodes.push({ kind: 'podcast', id: podcast.id, podcast, unit, status: extra(podcast.id) });
      for (const call of CALLS) if (call.after === lesson.id) nodes.push({ kind: 'call', id: call.id, call, unit, status: extra(call.id) });
      for (const adventure of ADVENTURES) if (adventure.after === lesson.id) nodes.push({ kind: 'adventure', id: adventure.id, adventure, unit, status: extra(adventure.id) });
    });
    const unlocked = nodes.some((n) => n.kind === 'lesson' && n.status !== 'locked');
    return { unit, nodes, unlocked };
  });
}

export function currentLessonId(r: Records): string | null {
  const current = buildMap(r).flatMap((u) => u.nodes).filter((n) => n.kind === 'lesson' && n.status === 'current');
  return (current.find((n) => n.kind === 'lesson' && n.frontier) ?? current.find((n) => n.kind === 'lesson' && !n.lesson.review) ?? current[0])?.id ?? null;
}

/* ───────────── unit skip test ("Jump here?") ───────────── */

/** Checkpoint chest ids along a unit's trail: after the 3rd lesson and at the end (same rule as buildMap). */
export const unitChestIds = (unit: Unit): { id: string; after: string }[] =>
  unit.lessons.flatMap((l, i) => (i === 2 || i === unit.lessons.length - 1 ? [{ id: `chest-${unit.id}-${i + 1}`, after: l.id }] : []));

/** The unit "Jump here?" is offered on: the first unit (with lessons) whose lessons are all still locked. */
export function jumpTarget(r: Records): Unit | null {
  return buildMap(r).find((u) => u.unit.lessons.length > 0 && !u.unlocked)?.unit ?? null;
}

export interface SkipPlan {
  unit: Unit;
  /** Every lesson before the unit without a record (unit reviews too): marked done with `skipped` on a pass. */
  lessonIds: string[];
  /** Checkpoint chests that sit behind a skipped lesson: closed for good (claimed, no reward) so a jump isn't a chest farm. */
  chestIds: string[];
}

/** What passing the skip test for `unitId` does, or null when that unit isn't the one on offer. */
export function skipPlan(r: Records, unitId: string): SkipPlan | null {
  const unit = jumpTarget(r);
  if (!unit || unit.id !== unitId) return null;
  const before = UNITS.slice(0, UNITS.indexOf(unit));
  const lessonIds = before.flatMap((u) => u.lessons.filter((l) => !r.lessons[l.id]).map((l) => l.id));
  const chestIds = before.flatMap((u) => unitChestIds(u).filter((c) => lessonIds.includes(c.after) && !r.claimedChests.includes(c.id)).map((c) => c.id));
  return { unit, lessonIds, chestIds };
}
