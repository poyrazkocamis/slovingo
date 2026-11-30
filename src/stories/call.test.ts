import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CALLS, CALL_BY_ID, CONFUSED, callLines } from '../content/calls';
import { LESSON_BY_ID } from '../content/units';
import { VOCAB_BY_ID } from '../content/vocab';
import manifest from '../content/audio.json';
import { audioKey, type VoiceId } from '../lib/voices';
import { buildMap } from '../engine/progress';
import { advance, answer, callAccuracy, clock, estimateSeconds, isOver, replyCount, replyOrder, startCall, type CallState } from './call';
import type { useGame as UseGame } from '../store/game';

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
};
let useGame: typeof UseGame;
beforeAll(async () => {
  useGame = (await import('../store/game')).useGame;
});

const luka = CALL_BY_ID['call-luka'];
const clipFile = (text: string, voice: VoiceId) => (manifest as Record<string, string>)[audioKey(voice, text)];

/** Plays a whole call: lines move on, replies get `offFirst` off taps before the fitting one. */
function playThrough(offFirst = 0) {
  let st: CallState = startCall();
  const reactions: string[] = [];
  let guard = 0;
  while (!isOver(luka, st) && guard++ < 200) {
    const b = luka.beats[st.idx];
    if (b.t === 'line') st = advance(luka, st);
    else {
      for (let k = 0; k < offFirst; k++) {
        const r = answer(luka, st, b.options[1 + (k % 2)]);
        expect(r.ok).toBe(false);
        if (!r.ok) reactions.push(r.react.sl);
        st = r.state;
      }
      const r = answer(luka, st, b.options[0]);
      expect(r.ok).toBe(true);
      st = r.state;
    }
  }
  return { st, reactions };
}

describe('call flow', () => {
  it('a fitting reply moves on, an off reply stays on the same beat with a confused reaction', () => {
    let st = advance(luka, startCall());
    expect(luka.beats[st.idx].t).toBe('reply');
    const off = answer(luka, st, 'Lahko noč!');
    expect(off.ok).toBe(false);
    if (off.ok) return;
    expect(off.react).toEqual(CONFUSED[0]);
    expect(off.state.idx).toBe(st.idx);
    expect(off.state.tried[st.idx]).toEqual(['Lahko noč!']);
    expect(off.state.mistakes).toBe(1);
    // a second miss: a longer "Kaj? Ne razumem."
    const off2 = answer(luka, off.state, 'Dober tek!');
    expect(!off2.ok && off2.react).toEqual(CONFUSED[1]);
    st = off2.state;
    const ok = answer(luka, st, 'Živjo, Luka!');
    expect(ok.ok).toBe(true);
    expect(ok.state.idx).toBe(st.idx + 1);
    expect(ok.state.mistakes).toBe(2);
  });

  it('advance does not skip a reply, and the same off option twice is tried once', () => {
    const st = advance(luka, startCall());
    expect(advance(luka, st)).toBe(st);
    const a = answer(luka, st, 'Lahko noč!');
    const b = answer(luka, a.state, 'Lahko noč!');
    expect(b.state.tried[st.idx]).toEqual(['Lahko noč!']);
  });

  it('completes, and counts mistakes for accuracy', () => {
    const clean = playThrough(0);
    expect(isOver(luka, clean.st)).toBe(true);
    expect(clean.st.mistakes).toBe(0);
    expect(callAccuracy(luka, 0)).toBe(1);
    const messy = playThrough(1);
    expect(messy.st.mistakes).toBe(replyCount(luka));
    expect(messy.reactions.every((r) => r === 'Kaj?')).toBe(true);
    expect(callAccuracy(luka, messy.st.mistakes)).toBeCloseTo(0.5);
  });

  it('shuffles reply options stably', () => {
    const b = luka.beats[1];
    if (b.t !== 'reply') throw new Error('expected reply');
    expect(replyOrder(b, 5)).toEqual(replyOrder(b, 5));
    expect([...replyOrder(b, 5)].sort()).toEqual([...b.options].sort());
    const firsts = new Set(Array.from({ length: 12 }, (_, i) => replyOrder(b, i + 1)[0]));
    expect(firsts.size).toBeGreaterThan(1);
  });

  it('formats the call clock', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(67.8)).toBe('1:07');
  });
});

describe('call rewards', () => {
  beforeEach(() => useGame.getState().resetAll());

  it('pays XP, saves the call as done and puts its words into SRS', () => {
    const before = useGame.getState().xpTotal;
    const n = replyCount(luka);
    const sum = useGame.getState().completeLesson({ lessonId: luka.id, correct: n, total: n, mistakes: 1, maxCombo: 0, words: luka.words, wordResults: {} });
    expect(sum.xp.total).toBeGreaterThan(0);
    const g = useGame.getState();
    expect(g.xpTotal).toBe(before + sum.xp.total);
    expect(g.lessons[luka.id]).toBeTruthy();
    for (const w of luka.words) expect(g.srs[w], w).toBeTruthy();
  });

  it('shows on the map after its lesson: locked, open once the lesson is done, then done', () => {
    const node = (lessons: Record<string, { perfect: boolean }>) => buildMap({ lessons, claimedChests: [] }).flatMap((u) => u.nodes).find((n) => n.id === luka.id);
    expect(node({})).toMatchObject({ kind: 'call', status: 'locked' });
    expect(node({ [luka.after]: { perfect: false } })).toMatchObject({ kind: 'call', status: 'open' });
    expect(node({ [luka.after]: { perfect: false }, [luka.id]: { perfect: true } })).toMatchObject({ status: 'done' });
  });
});

describe('call content', () => {
  it('has the two first calls, unlocked after Unit 3 (Luka) and Unit 6 (Nika)', () => {
    expect(CALLS.map((c) => [c.id, c.cast, c.after])).toEqual([
      ['call-luka', 'luka', 'u3l3'],
      ['call-nika', 'nika', 'u6l4'],
    ]);
  });

  for (const c of CALLS)
    describe(c.id, () => {
      it('is well formed', () => {
        expect(c.verified).toBe(false);
        expect(LESSON_BY_ID[c.after], c.after).toBeTruthy();
        for (const w of c.words) expect(VOCAB_BY_ID[w], w).toBeTruthy();
        expect(c.beats[0].t).toBe('line'); // the caller speaks first
        expect(c.beats[c.beats.length - 1].t).toBe('reply'); // you say bye
        expect(replyCount(c)).toBeGreaterThanOrEqual(4);
        for (const b of c.beats) {
          if (b.t !== 'reply') continue;
          expect(b.options).toHaveLength(3);
          expect(new Set(b.options).size).toBe(3);
          for (const o of b.options) expect(CONFUSED.map((x) => x.sl)).not.toContain(o);
        }
        // no two replies in a row: the caller always answers before you speak again
        c.beats.forEach((b, i) => i > 0 && b.t === 'reply' && expect(c.beats[i - 1].t, `${c.id} beat ${i}`).toBe('line'));
      });

      it('lasts about 60–90 seconds', () => {
        const s = estimateSeconds(c);
        expect(s).toBeGreaterThanOrEqual(60);
        expect(s).toBeLessThanOrEqual(90);
      });

      it('every line and reaction has a voice clip in the right voice', () => {
        for (const l of callLines(c)) expect(clipFile(l.sl, l.who === 'you' ? 'narrator' : l.who), l.sl).toBeTruthy();
        for (const r of CONFUSED) expect(clipFile(r.sl, c.cast), r.sl).toBeTruthy();
        for (const b of c.beats) if (b.t === 'reply') for (const o of b.options) expect(clipFile(o, 'narrator'), o).toBeTruthy();
      });
    });
});
