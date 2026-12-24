import { UNITS } from '../content/units';
import type { Lesson, Unit } from '../content/types';
import { STORIES, type Story } from '../content/stories';
import { PODCASTS, type Podcast } from '../content/podcasts';
import { CALLS, type Call } from '../content/calls';
import { ADVENTURES, type Adventure } from '../content/adventures';
import { roundInfo } from './rounds';

export type NodeStatus = 'locked' | 'current' | 'done' | 'perfect';

export type MapNode =
  /** `round` of `rounds`: practice rounds finished on this node (the ring around it). */
  | { kind: 'lesson'; id: string; lesson: Lesson; unit: Unit; status: NodeStatus; index: number; frontier?: boolean; legendary?: boolean; skipped?: boolean; round: number; rounds: number }
  | { kind: 'chest'; id: string; unit: Unit; status: 'locked' | 'ready' | 'claimed'; tier: 'wood' | 'gold' }
  | { kind: 'planned'; id: string; title: string; unit: Unit }
  | { kind: 'story'; id: string; story: Story; unit: Unit; status: ExtraStatus }
  | { kind: 'podcast'; id: string; podcast: Podcast; unit: Unit; status: ExtraStatus }
  | { kind: 'call'; id: string; call: Call; unit: Unit; status: ExtraStatus }
  | { kind: 'adventure'; id: string; adventure: Adventure; unit: Unit; status: ExtraStatus };

/** Stories, podcasts, calls and adventures open once their lesson is done and never block the trail. */
export type ExtraStatus = 'locked' | 'open' | 'done';

export type LessonRec = { perfect: boolean; legendary?: boolean; skipped?: boolean; rounds?: number };

interface Records {
  /** A record means "played at least once" (or `skipped` by a unit skip test). */
  lessons: Record<string, LessonRec | undefined>;
  claimedChests: string[];
}

/**
 * Duolingo-style repetition: a lesson node is played LESSON_ROUNDS times (the lesson, then shorter practice rounds
 * on the same words, each a different job, see engine/rounds.ts) before it counts as done and the next node opens. Unit reviews and story-only
 * lessons are one round.
 */
export const LESSON_ROUNDS = 4;
export const roundsFor = (lesson: Lesson) => (lesson.review || lesson.exercises.every((e) => e.type === 'dialogue') ? 1 : LESSON_ROUNDS);

/** Rounds finished on a lesson. Records from before rounds existed (no `rounds`), skips and Legendary passes count as full. */
export function roundsDone(rec: LessonRec | undefined, lesson: Lesson): number {
  const total = roundsFor(lesson);
  if (!rec) return 0;
  if (rec.rounds === undefined || rec.skipped || rec.legendary) return total;
  return Math.min(total, rec.rounds);
}
/**
 * Which round to build next for a lesson: the rounds count up while the node is in progress; replaying a finished
 * node cycles through the practice rounds (1, 2, 3) so it never plays the same way twice in a row.
 */
export function nextRound(rec: (LessonRec & { completions?: number }) | undefined, lesson: Lesson): number {
  if (!rec || rec.skipped) return 0;
  if (!lessonFull(rec, lesson)) return roundsDone(rec, lesson);
  return 1 + ((rec.completions ?? 0) % 3);
}
/** Results-screen text right after a round of a lesson node (null for anything else). */
export function roundMessage(rec: LessonRec | undefined, lesson: Lesson | undefined, audio = true): { heading: string; message: string } | null {
  if (!rec || !lesson || rec.rounds === undefined) return null;
  const total = roundsFor(lesson);
  if (total < 2 || rec.rounds > total) return null;
  const left = total - rec.rounds;
  const next = roundInfo(rec.rounds, audio);
  if (left === 0) return { heading: 'Lesson mastered!', message: `All ${total} rounds done. The next lesson is open!` };
  return { heading: `Round ${rec.rounds} of ${total} done!`, message: `Next round: ${next.name}. ${next.blurb}${left === 1 ? ' Then the next lesson opens.' : ''}` };
}
export const lessonFull = (rec: LessonRec | undefined, lesson: Lesson) => !!rec && roundsDone(rec, lesson) >= roundsFor(lesson);

/** Ids of the stories, podcasts, calls and adventures that are open or done (the map's own rule, for Practice). */
export function openExtras(r: Records): Set<string> {
  return new Set(buildMap(r).flatMap((u) => u.nodes).filter((n) => (n.kind === 'story' || n.kind === 'podcast' || n.kind === 'call' || n.kind === 'adventure') && n.status !== 'locked').map((n) => n.id));
}

/** Lays out every unit as a list of map nodes with their lock state. */
export function buildMap(r: Records): { unit: Unit; nodes: MapNode[]; unlocked: boolean }[] {
  // Linear path: a lesson opens when the one before it is done. Progress is measured from the furthest
  // finished lesson, so a lesson added to the course later (behind you) opens without re-locking anything.
  const order = UNITS.flatMap((u) => u.lessons.filter((l) => !l.review));
  // The furthest played lesson counts as finished only once all its rounds are done; anything behind a played
  // lesson counts as finished whatever its rounds (older saves, lessons added later).
  let lastRec = -1;
  order.forEach((l, i) => {
    if (r.lessons[l.id]) lastRec = i;
  });
  const last = lastRec >= 0 && !lessonFull(r.lessons[order[lastRec].id], order[lastRec]) ? lastRec - 1 : lastRec;
  const frontierId = order.slice(last + 1).find((l) => !lessonFull(r.lessons[l.id], l))?.id ?? null;
  const reachable = (id: string) => order.findIndex((l) => l.id === id) <= last + 1;
  return UNITS.map((unit) => {
    const nodes: MapNode[] = [];
    unit.lessons.forEach((lesson, i) => {
      const rec = r.lessons[lesson.id];
      const rounds = roundsFor(lesson);
      const inProgress = !!rec && lesson.id === frontierId && !lessonFull(rec, lesson);
      const round = rec && !inProgress ? rounds : roundsDone(rec, lesson);
      let status: NodeStatus;
      if (inProgress) status = 'current';
      else if (rec) status = rec.perfect ? 'perfect' : 'done';
      else if (lesson.review) {
        // A unit review opens once the unit's lessons are done, but never blocks the next unit.
        const unitDone = unit.lessons.every((l) => l.review || order.indexOf(l) <= last);
        status = unitDone ? 'current' : 'locked';
      } else status = reachable(lesson.id) ? 'current' : 'locked';
      nodes.push({ kind: 'lesson', id: lesson.id, lesson, unit, status, index: i, frontier: lesson.id === frontierId, legendary: !!rec?.legendary, skipped: !!rec?.skipped, round, rounds });
      // checkpoint chests: after the 3rd lesson and at the end of the unit
      if (i === 2 || i === unit.lessons.length - 1) {
        const id = `chest-${unit.id}-${i + 1}`;
        const claimed = r.claimedChests.includes(id);
        const ready = !!rec && !inProgress; // the chest opens once the lesson's rounds are all done
        nodes.push({ kind: 'chest', id, unit, status: claimed ? 'claimed' : ready ? 'ready' : 'locked', tier: i === unit.lessons.length - 1 ? 'gold' : 'wood' });
      }
      // stories, calls, podcasts and adventures open once the lesson before them is mastered (all its rounds)
      const extra = (id: string): ExtraStatus => (r.lessons[id] ? 'done' : rec && !inProgress ? 'open' : 'locked');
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
