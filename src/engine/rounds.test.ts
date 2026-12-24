import { describe, expect, it } from 'vitest';
import { buildMap, LESSON_ROUNDS, nextRound, openExtras, roundMessage, roundsFor } from './progress';
import { STORIES } from '../content/stories';
import { buildLesson } from './build';
import { ROUND_LEN, roundInfo, taskKey } from './rounds';
import { ALL_LESSONS } from '../content/units';
import { SENTENCES } from '../content/sentences';
import { falseMeaning, knownByLesson, spellable } from './build';
import { checkAnswer, checkTiles } from '../lib/answer';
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

describe('every round is a different job (GitHub issue 6)', () => {
  const lessons = ALL_LESSONS.filter((l) => roundsFor(l) > 1);
  const four = (l: (typeof lessons)[number], seed: number, audio = true) =>
    [0, 1, 2, 3].map((round) => buildLesson(l, { round, audio, rng: seededRng(`${l.id}-${round}-${seed}`) }).filter((e) => e.kind !== 'teach'));

  it('at most a quarter of a round repeats a task from the rounds before it (it was over three quarters)', () => {
    let same = 0;
    let total = 0;
    for (const l of lessons) {
      const seen = new Set<string>();
      four(l, 1).forEach((round, i) => {
        if (i) for (const e of round) (total++, seen.has(taskKey(e)) && same++);
        round.forEach((e) => seen.add(taskKey(e)));
      });
    }
    expect(same / total).toBeLessThan(0.25);
  });
  it('no round asks the same task twice, and each new word turns up', () => {
    for (const l of lessons)
      for (const audio of [true, false])
        four(l, 2, audio).forEach((round, i) => {
          if (!i) return;
          const keys = round.map(taskKey);
          expect(keys.filter((k, j) => keys.indexOf(k) !== j), `${l.id} round ${i + 1}`).toEqual([]);
          expect(round.length, `${l.id} round ${i + 1}`).toBeGreaterThanOrEqual(7);
          const used = new Set(round.flatMap((e) => e.words));
          const left = l.newWords.filter((id) => !used.has(id));
          expect(round.length < ROUND_LEN ? left : [], `${l.id} round ${i + 1}`).toEqual([]);
        });
  });
  it('without audio nothing is heard-only', () => {
    for (const l of lessons)
      for (const e of four(l, 3, false).flat()) {
        expect(['listen', 'matchAudio']).not.toContain(e.kind);
        expect('audioOnly' in e && e.audioOnly, e.key).toBeFalsy();
        expect(e.kind === 'dialogue' && e.mode === 'listen').toBe(false);
      }
  });
  it('spelling and built replies can be answered with their own tiles; new sentences use known words only', () => {
    for (const l of lessons) {
      const known = knownByLesson(l.id);
      for (const e of four(l, 4).flat()) {
        if (e.kind === 'spell') {
          const pool = e.letters.map((x) => x.text);
          for (const c of e.accepted[0]) pool.splice(pool.indexOf(c), 1);
          expect(pool.length).toBe(e.letters.length - e.accepted[0].length);
          expect(checkAnswer(e.accepted[0], e.accepted, { typos: false }).ok).toBe(true);
        }
        if (e.kind === 'dialogue' && e.mode === 'build') {
          const have = e.tiles!.map((x) => x.text.toLowerCase());
          const need = e.accepted![0].replace(/[.,!?]/g, '').toLowerCase().split(' ');
          expect(need.every((w) => have.includes(w)), e.answerText).toBe(true);
          expect(checkTiles(need, e.accepted!).ok).toBe(true);
        }
        if (e.fresh) expect(e.words.filter((id) => !known.has(id)), l.id).toEqual([]);
      }
    }
  });
  it('"wrong" claims are really wrong: never an accepted meaning, never just a part of it', () => {
    const plain = (x: string) => x.toLowerCase().replace(/[^\p{L}' ]/gu, '').trim();
    for (const s of SENTENCES) {
      const lie = falseMeaning(s, null, seededRng(s.id));
      if (!lie) continue;
      const right = [s.en, ...(s.enAlts ?? [])].map(plain);
      expect(right, s.sl).not.toContain(plain(lie));
      expect(plain(lie).split(' ').some((x) => !right.join(' ').split(' ').includes(x)), `${s.sl}: ${lie}`).toBe(true);
    }
    expect(spellable('dober_dan')).toBe(false);
  });
  it('the results name the next round, and the listening round has a silent stand-in', () => {
    const l = LESSON_BY_ID.u4l1;
    expect(roundMessage({ perfect: false, rounds: 1 }, l)?.message).toContain('Next round: Listen.');
    expect(roundMessage({ perfect: false, rounds: 1 }, l, false)?.message).toContain('Next round: Spot it.');
    expect(roundMessage({ perfect: false, rounds: 4 }, l)?.heading).toBe('Lesson mastered!');
    expect(new Set([0, 1, 2, 3].map((r) => roundInfo(r).name)).size).toBe(4);
  });
});
