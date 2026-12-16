import { describe, expect, it } from 'vitest';
import { buildMap, LESSON_ROUNDS, nextRound, openExtras } from './progress';
import { STORIES } from '../content/stories';
import { buildLesson, ROUND_LEN } from './build';
import { LESSON_BY_ID } from '../content/units';
import { seededRng } from './build';

const lessonNodes = (lessons: Record<string, { perfect: boolean; rounds?: number }>) =>
  buildMap({ lessons, claimedChests: [] }).flatMap((u) => u.nodes).filter((n) => n.kind === 'lesson');

describe('practice rounds per lesson node', () => {
  it('a lesson stays current (and the next locked) until all its rounds are played', () => {
    const n = lessonNodes({ u1l1: { perfect: false, rounds: 1 } });
    expect(n[0]).toMatchObject({ id: 'u1l1', status: 'current', round: 1, rounds: LESSON_ROUNDS });
    expect(n[1]).toMatchObject({ id: 'u1l2', status: 'locked' });
    const full = lessonNodes({ u1l1: { perfect: false, rounds: LESSON_ROUNDS } });
    expect(full[0]).toMatchObject({ status: 'done', round: LESSON_ROUNDS });
    expect(full[1]).toMatchObject({ id: 'u1l2', status: 'current', round: 0 });
  });
  it('untouched lessons have an empty ring', () => {
    expect(lessonNodes({})[0]).toMatchObject({ round: 0 });
  });
  it('older saves (no rounds) and lessons behind a played one count as finished', () => {
    const n = lessonNodes({ u1l1: { perfect: false }, u1l2: { perfect: false, rounds: 1 }, u1l3: { perfect: false, rounds: 2 } });
    expect(n.slice(0, 4).map((x) => x.status)).toEqual(['done', 'done', 'current', 'locked']);
  });
  it('the checkpoint chest waits for the lesson to be finished', () => {
    const chest = (r: number) => buildMap({ lessons: { u1l1: { perfect: false }, u1l2: { perfect: false }, u1l3: { perfect: false, rounds: r } }, claimedChests: [] })[0].nodes.find((x) => x.kind === 'chest');
    expect(chest(1)).toMatchObject({ status: 'locked' });
    expect(chest(LESSON_ROUNDS)).toMatchObject({ status: 'ready' });
  });
  it('stories, calls, podcasts and adventures wait for all rounds of their lesson', () => {
    const lessons = { u1l1: { perfect: false }, u1l2: { perfect: false }, u1l3: { perfect: false } };
    const storyAfterL4 = (r: number) => openExtras({ lessons: { ...lessons, u1l4: { perfect: false, rounds: r } }, claimedChests: [] });
    const id = STORIES.find((st) => st.after === 'u1l4')!.id;
    expect(storyAfterL4(1).has(id)).toBe(false);
    expect(storyAfterL4(LESSON_ROUNDS - 1).has(id)).toBe(false);
    expect(storyAfterL4(LESSON_ROUNDS).has(id)).toBe(true);
    // older saves (no rounds) keep what they had
    expect(openExtras({ lessons: { ...lessons, u1l4: { perfect: false } }, claimedChests: [] }).has(id)).toBe(true);
  });
  it('next round counts up, then cycles 1–3 on a finished node', () => {
    const l = LESSON_BY_ID.u2l3;
    expect(nextRound(undefined, l)).toBe(0);
    expect(nextRound({ perfect: false, rounds: 2, completions: 2 }, l)).toBe(2);
    expect([4, 5, 6].map((c) => nextRound({ perfect: false, rounds: 4, completions: c }, l))).toEqual([2, 3, 1]);
  });
  it('practice rounds never teach, are short, and get harder', () => {
    const l = LESSON_BY_ID.u2l3;
    const typed = (round: number) => {
      let n = 0;
      for (let i = 0; i < 20; i++) {
        const ex = buildLesson(l, { round, rng: seededRng(`r${round}-${i}`), audio: false });
        expect(ex.some((e) => e.kind === 'teach')).toBe(false);
        expect(ex.length).toBeLessThanOrEqual(ROUND_LEN);
        n += ex.filter((e) => e.kind === 'type').length;
      }
      return n;
    };
    expect(typed(3)).toBeGreaterThan(typed(1));
  });
});
