import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ADVENTURES, ADVENTURE_BY_ID, adventureLines, type Adventure } from '../content/adventures';
import { LESSON_BY_ID } from '../content/units';
import { VOCAB_BY_ID } from '../content/vocab';
import manifest from '../content/audio.json';
import { audioKey, type VoiceId } from '../lib/voices';
import { buildMap } from '../engine/progress';
import {
  adventureXp,
  chatFor,
  checkAdventure,
  endNode,
  firstTries,
  isComplete,
  leaveChat,
  nodeById,
  openHotspot,
  optionOrder,
  reply,
  requiredDone,
  starsFor,
  startAdventure,
  type AdvState,
} from './engine';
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

const pek = ADVENTURE_BY_ID['adv-pekarna'];

/** Picks a reply and returns the new state (fails the test if the option doesn't exist). */
function say(a: Adventure, st: AdvState, sl: string): AdvState {
  const r = reply(a, st, sl);
  expect(r, `no option "${sl}" at ${st.node}`).not.toBeNull();
  return r!.state;
}

/** The whole Gregor errand with fitting replies: burek first, then the coffee. */
function errand(st: AdvState): AdvState {
  st = openHotspot(pek, st, 'gregor');
  for (const sl of ['Dober dan!', 'En burek, prosim.', 'Eno kavo, prosim.', 'To je vse, hvala.', 'Koliko stane?', 'Izvolite.', 'Hvala, nasvidenje!']) st = say(pek, st, sl);
  return st;
}

describe('adventure engine: dialogue graph', () => {
  it('a talk hotspot opens the chat that fits the goals done', () => {
    let st = startAdventure();
    expect(chatFor(pek, st, 'gregor')).toBe('g-hello');
    st = openHotspot(pek, st, 'gregor');
    expect(st.node).toBe('g-hello');
    expect(st.with).toBe('gregor');
    st = say(pek, st, 'Dober dan!');
    expect(st.goals).toEqual(['pozdravi']);
    expect(st.node).toBe('g-order');
    // walking away keeps the greeting; next time Gregor starts at the order
    st = leaveChat(st);
    expect(st.node).toBeNull();
    expect(chatFor(pek, st, 'gregor')).toBe('g-order');
  });

  it('walks the graph down either branch of the order', () => {
    let st = openHotspot(pek, startAdventure(), 'gregor');
    st = say(pek, st, 'Dober dan!');
    const coffeeFirst = say(pek, st, 'Eno kavo, prosim.');
    expect(coffeeFirst.node).toBe('g-more-burek');
    expect(say(pek, coffeeFirst, 'En burek, prosim.').node).toBe('g-order-done');
    const burekFirst = say(pek, st, 'En burek, prosim.');
    expect(burekFirst.node).toBe('g-more-kava');
    expect(say(pek, burekFirst, 'Eno kavo, prosim.').node).toBe('g-order-done');
  });

  it('an off reply gets an in-world reaction and the same node asks again', () => {
    let st = openHotspot(pek, startAdventure(), 'gregor');
    const r = reply(pek, st, 'Lahko noč!')!;
    expect(r.tag).toBe('off');
    if (r.tag !== 'off') throw new Error();
    expect(r.react.who).toBe('gregor');
    expect(r.react.sl).toBe('Prosim?');
    st = r.state;
    expect(st.node).toBe('g-hello');
    expect(st.tried).toEqual(['Lahko noč!']);
    expect(st.offs).toBe(1);
    expect(st.goals).toEqual([]);
    // retry with the fitting one moves on and clears the set-aside options
    st = say(pek, st, 'Dober dan!');
    expect(st.node).toBe('g-order');
    expect(st.tried).toEqual([]);
  });

  it('the budget is enforced in-world: coffee with milk is a thought, not a red X', () => {
    let st = openHotspot(pek, startAdventure(), 'gregor');
    st = say(pek, st, 'Dober dan!');
    st = say(pek, st, 'En burek, prosim.');
    const r = reply(pek, st, 'Kavo z mlekom, prosim.')!;
    expect(r.tag).toBe('off');
    if (r.tag === 'off') expect(r.react.who).toBe('think');
    expect(r.state.node).toBe('g-more-kava');
  });

  it('an acceptable reply moves on with a note and costs the first-try star', () => {
    let st = openHotspot(pek, startAdventure(), 'gregor');
    const r = reply(pek, st, 'Živjo!')!;
    expect(r.tag).toBe('acceptable');
    expect(r.note).toMatch(/polite/);
    st = r.state;
    expect(st.goals).toContain('pozdravi');
    expect(st.node).toBe('g-order');
    expect(st.firstTry['g-hello']).toBe('acceptable');
  });

  it('a node without options says its lines and ends the chat', () => {
    let st = openHotspot(pek, startAdventure(), 'marta');
    st = say(pek, st, 'Dobro, hvala. In vi?');
    expect(st.node).toBe('m-tip');
    expect(nodeById(pek, st.node)!.options).toBeUndefined();
    st = endNode(pek, st);
    expect(st.node).toBeNull();
    expect(st.goals).toEqual(['marta']);
    // Marta has nothing more: no chat, just her idle line
    expect(chatFor(pek, st, 'marta')).toBeNull();
  });

  it('ignores hotspot taps while a chat is open, and unknown replies', () => {
    let st = openHotspot(pek, startAdventure(), 'gregor');
    expect(openHotspot(pek, st, 'marta')).toBe(st);
    expect(reply(pek, st, 'Nonsense')).toBeNull();
    st = leaveChat(st);
    expect(reply(pek, st, 'Dober dan!')).toBeNull();
  });
});

describe('adventure engine: goals in any order', () => {
  it('can do the bonus, read the board and look around before, between or after the errand', () => {
    // bonus first
    let a = openHotspot(pek, startAdventure(), 'marta');
    a = endNode(pek, say(pek, a, 'Dobro, hvala. In vi?'));
    a = openHotspot(pek, a, 'cenik');
    a = errand(a);
    expect(a.goals).toEqual(['marta', 'pozdravi', 'naroci', 'placaj']);
    expect(isComplete(pek, a)).toBe(true);

    // errand first, bonus after: the goals arrive in another order, same result
    let b = errand(startAdventure());
    expect(isComplete(pek, b)).toBe(true);
    b = endNode(pek, say(pek, openHotspot(pek, b, 'marta'), 'Dobro, hvala. In vi?'));
    expect(b.goals).toEqual(['pozdravi', 'naroci', 'placaj', 'marta']);
  });

  it('paying waits for the order: Gregor picks the chat from the goals', () => {
    let st = openHotspot(pek, startAdventure(), 'gregor');
    st = leaveChat(say(pek, st, 'Dober dan!'));
    expect(chatFor(pek, st, 'gregor')).toBe('g-order');
    st = openHotspot(pek, st, 'gregor');
    for (const sl of ['Eno kavo, prosim.', 'En burek, prosim.', 'To je vse, hvala.']) st = say(pek, st, sl);
    expect(st.goals).toContain('naroci');
    st = leaveChat(st);
    expect(chatFor(pek, st, 'gregor')).toBe('g-pay');
  });

  it('is complete only when every required goal is done and no chat is open', () => {
    let st = openHotspot(pek, startAdventure(), 'gregor');
    for (const sl of ['Dober dan!', 'En burek, prosim.', 'Eno kavo, prosim.', 'To je vse, hvala.', 'Koliko stane?', 'Izvolite.']) st = say(pek, st, sl);
    expect(requiredDone(pek, st)).toBe(true);
    expect(isComplete(pek, st)).toBe(false); // still saying goodbye
    st = say(pek, st, 'Hvala, nasvidenje!');
    expect(isComplete(pek, st)).toBe(true);
  });

  it('a read hotspot can complete a goal just by opening it', () => {
    const a: Adventure = { ...pek, goals: [...pek.goals, { id: 'read', sl: 'Preberi', en: 'Read' }], hotspots: pek.hotspots.map((h) => (h.id === 'cenik' ? { ...h, done: ['read'] } : h)) };
    const st = openHotspot(a, startAdventure(), 'cenik');
    expect(st.goals).toEqual(['read']);
    expect(st.seen).toEqual(['cenik']);
  });
});

describe('adventure engine: stars and XP', () => {
  it('3 stars when every reply fits first time', () => {
    const st = errand(startAdventure());
    expect(firstTries(st)).toEqual({ replies: 7, firstTime: 7 });
    expect(starsFor(st)).toBe(3);
  });

  it('a retry on the same node counts once, on the first pick', () => {
    let st = openHotspot(pek, startAdventure(), 'gregor');
    st = reply(pek, st, 'Lahko noč!')!.state;
    st = say(pek, st, 'Dober dan!');
    expect(st.firstTry['g-hello']).toBe('off');
    // coming back to a node later doesn't reset its first try
    st = leaveChat(st);
    st = openHotspot(pek, st, 'gregor');
    st = say(pek, st, 'En burek, prosim.');
    expect(st.firstTry['g-order']).toBe('correct');
    expect(firstTries(st)).toEqual({ replies: 2, firstTime: 1 });
  });

  it('2 stars at 60 % first-time replies or more, 1 below', () => {
    const fake = (correct: number, other: number): AdvState => ({
      ...startAdventure(),
      firstTry: Object.fromEntries([...Array(correct)].map((_, i) => [`c${i}`, 'correct' as const]).concat([...Array(other)].map((_, i) => [`o${i}`, i % 2 ? 'acceptable' : 'off'] as [string, 'off']))),
    });
    expect(starsFor(fake(5, 0))).toBe(3);
    expect(starsFor(fake(6, 1))).toBe(2);
    expect(starsFor(fake(3, 2))).toBe(2);
    expect(starsFor(fake(2, 2))).toBe(1);
    expect(starsFor(fake(0, 4))).toBe(1);
  });

  it('XP: 15 + 5 per star + 5 per bonus goal', () => {
    expect(adventureXp(1, 0)).toBe(20);
    expect(adventureXp(3, 0)).toBe(30);
    expect(adventureXp(3, 1)).toBe(35);
  });

  it('options come in a stable shuffled order', () => {
    const opts = nodeById(pek, 'g-hello')!.options!;
    expect(optionOrder(opts, 7).map((o) => o.sl)).toEqual(optionOrder(opts, 7).map((o) => o.sl));
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => optionOrder(opts, s)[0].sl));
    expect(firsts.size).toBeGreaterThan(1);
  });
});

describe('adventures in the app', () => {
  beforeEach(() => useGame.getState().resetAll());

  it('finishing pays fixed XP, keeps the best stars and puts the learn list into SRS', () => {
    const before = useGame.getState().xpTotal;
    const { summary, prevStars } = useGame.getState().finishAdventure({ id: pek.id, stars: 2, xp: adventureXp(2, 1), replies: 7, firstTime: 5, offs: 2, words: pek.learn });
    expect(prevStars).toBe(0);
    expect(summary.xp.total).toBe(30);
    const g = useGame.getState();
    expect(g.xpTotal).toBe(before + 30);
    expect(g.adventureStars?.[pek.id]).toBe(2);
    expect(g.lessons[pek.id]).toBeTruthy();
    for (const w of pek.learn) expect(g.srs[w], w).toBeTruthy();
    // a worse replay doesn't lower the stars
    useGame.getState().finishAdventure({ id: pek.id, stars: 1, xp: 20, replies: 7, firstTime: 1, offs: 6, words: pek.learn });
    expect(useGame.getState().adventureStars?.[pek.id]).toBe(2);
  });

  it('sits on the map right after its lesson and opens with it', () => {
    const node = (lessons: Record<string, { perfect: boolean }>) => buildMap({ lessons, claimedChests: [] }).flatMap((u) => u.nodes).find((n) => n.id === pek.id) as { status: string } | undefined;
    expect(node({})?.status).toBe('locked');
    expect(node({ [pek.after]: { perfect: false } })?.status).toBe('open');
    expect(node({ [pek.after]: { perfect: false }, [pek.id]: { perfect: true } })?.status).toBe('done');
    const nodes = buildMap({ lessons: {}, claimedChests: [] }).flatMap((u) => u.nodes);
    const i = nodes.findIndex((n) => n.id === pek.id);
    expect(nodes.slice(0, i).some((n) => n.id === pek.after)).toBe(true);
  });
});

describe('adventure content', () => {
  it.each(ADVENTURES.map((a) => [a.id, a] as const))('%s is well-formed', (_, a) => {
    expect(checkAdventure(a)).toEqual([]);
    expect(LESSON_BY_ID[a.after], a.after).toBeTruthy();
    expect(a.hotspots.length).toBeGreaterThanOrEqual(3);
    expect(a.hotspots.length).toBeLessThanOrEqual(6);
    const req = a.goals.filter((g) => !g.bonus).length;
    expect(req).toBeGreaterThanOrEqual(2);
    expect(req).toBeLessThanOrEqual(3);
    for (const w of a.learn) expect(VOCAB_BY_ID[w], w).toBeTruthy();
    expect(a.verified).toBe(false);
    for (const h of a.hotspots) {
      expect(h.x).toBeGreaterThanOrEqual(0);
      expect(h.x).toBeLessThanOrEqual(100);
      expect(h.y).toBeGreaterThanOrEqual(0);
      expect(h.y).toBeLessThanOrEqual(100);
    }
  });

  it('every spoken line has a clip in the right voice', () => {
    const m = manifest as Record<string, string>;
    const missing = ADVENTURES.flatMap(adventureLines)
      .map((l) => ({ voice: (l.who === 'you' ? 'narrator' : l.who) as VoiceId, sl: l.sl }))
      .filter((l) => !m[audioKey(l.voice, l.sl)])
      .map((l) => `${l.voice}: ${l.sl}`);
    expect(missing).toEqual([]);
  });

  it('a perfect walk through the pekarna is possible', () => {
    expect(isComplete(pek, errand(startAdventure()))).toBe(true);
  });
});
