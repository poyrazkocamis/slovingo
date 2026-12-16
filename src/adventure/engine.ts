/**
 * Adventure rules (pure, so they're tested without a browser). See content/adventures.ts for the data shape.
 * - Tapping a hotspot: `talk` opens the first chat that fits the goals done so far; the others just complete
 *   their `done` goals (reading the price board, …).
 * - In a chat, a node waits for a reply. `correct` and `acceptable` move on (completing goals, following
 *   `next`, or ending the chat). `off` keeps the same node open with that option set aside: no red X, no heart.
 * - Goals are done in whatever order the learner reaches them; the scene is complete when every required goal
 *   is done and no chat is open.
 * - Stars come from first tries: each reply node counts once, on the first option picked there.
 */
import type { AdvLine, AdvNode, AdvOption, Adventure, Hotspot, ReplyTag } from '../content/adventures';

export interface AdvState {
  /** Goal ids done, in the order they were done. */
  goals: string[];
  /** Open chat node, or null when roaming the scene. */
  node: string | null;
  /** The hotspot whose chat is open. */
  with: string | null;
  /** Tag of the first option picked at each reply node (counts once per node, ever). */
  firstTry: Record<string, ReplyTag>;
  /** Off options already tried at the open node. */
  tried: string[];
  /** Off replies over the whole scene. */
  offs: number;
  /** Hotspots opened at least once. */
  seen: string[];
}

export const startAdventure = (): AdvState => ({ goals: [], node: null, with: null, firstTry: {}, tried: [], offs: 0, seen: [] });

export const nodeById = (a: Adventure, id: string | null): AdvNode | undefined => (id ? a.nodes.find((n) => n.id === id) : undefined);
export const hotspotById = (a: Adventure, id: string): Hotspot | undefined => a.hotspots.find((h) => h.id === id);

const hasAll = (st: AdvState, ids: string[] = []) => ids.every((g) => st.goals.includes(g));
const hasAny = (st: AdvState, ids: string[] = []) => ids.some((g) => st.goals.includes(g));
const addGoals = (goals: string[], add: string[] = []) => [...goals, ...add.filter((g) => !goals.includes(g))];

/** The chat a talk hotspot would open now, or null (then the character just says their idle line). */
export function chatFor(a: Adventure, st: AdvState, hotspotId: string): string | null {
  const h = hotspotById(a, hotspotId);
  if (!h || h.kind !== 'talk') return null;
  return h.chats?.find((c) => hasAll(st, c.requires) && !hasAny(st, c.unless))?.start ?? null;
}

/** Taps a hotspot. Talk hotspots open their chat; the others complete their goals. Ignored while a chat is open. */
export function openHotspot(a: Adventure, st: AdvState, hotspotId: string): AdvState {
  const h = hotspotById(a, hotspotId);
  if (!h || st.node) return st;
  const seen = st.seen.includes(h.id) ? st.seen : [...st.seen, h.id];
  const goals = addGoals(st.goals, h.done);
  if (h.kind !== 'talk') return { ...st, seen, goals };
  const node = chatFor(a, st, h.id);
  return { ...st, seen, goals, node, with: node ? h.id : null, tried: [] };
}

export type ReplyResult =
  | { tag: 'correct' | 'acceptable'; option: AdvOption; state: AdvState; note?: string }
  /** `react` is the in-world reaction (a confused "Prosim?" or an English thought). */
  | { tag: 'off'; option: AdvOption; state: AdvState; react: AdvLine; note?: string };

/** Picks a reply (by its Slovenian text) at the open node. Null if there's no such option. */
export function reply(a: Adventure, st: AdvState, sl: string): ReplyResult | null {
  const n = nodeById(a, st.node);
  const option = n?.options?.find((o) => o.sl === sl);
  if (!n || !option) return null;
  const firstTry = n.id in st.firstTry ? st.firstTry : { ...st.firstTry, [n.id]: option.tag };
  if (option.tag === 'off') {
    const tried = st.tried.includes(sl) ? st.tried : [...st.tried, sl];
    return {
      tag: 'off',
      option,
      react: option.react ?? { who: 'think', en: 'Hmm, that doesn’t fit here. Try another one.' },
      note: option.note,
      state: { ...st, firstTry, tried, offs: st.offs + 1 },
    };
  }
  const next = option.next ?? null;
  return {
    tag: option.tag,
    option,
    note: option.note,
    state: { ...st, firstTry, goals: addGoals(st.goals, option.done), node: next, with: next ? st.with : null, tried: [] },
  };
}

/** Moves on from a node without options (it only says its lines): the chat ends. */
export function endNode(a: Adventure, st: AdvState): AdvState {
  const n = nodeById(a, st.node);
  if (!n || n.options?.length) return st;
  return { ...st, node: null, with: null, tried: [] };
}

/** Walks away from a chat. Goals already done stay done; the chat starts again from the top next time. */
export const leaveChat = (st: AdvState): AdvState => ({ ...st, node: null, with: null, tried: [] });

export const requiredGoals = (a: Adventure) => a.goals.filter((g) => !g.bonus);
export const bonusGoals = (a: Adventure) => a.goals.filter((g) => g.bonus);
export const requiredDone = (a: Adventure, st: AdvState) => requiredGoals(a).every((g) => st.goals.includes(g.id));
export const bonusDone = (a: Adventure, st: AdvState) => bonusGoals(a).filter((g) => st.goals.includes(g.id)).length;
export const isComplete = (a: Adventure, st: AdvState) => requiredDone(a, st) && st.node === null;

/** Replies counted for stars, and how many fitted first time. */
export function firstTries(st: AdvState): { replies: number; firstTime: number } {
  const tags = Object.values(st.firstTry);
  return { replies: tags.length, firstTime: tags.filter((t) => t === 'correct').length };
}

/** 3 stars: every reply fitted first time. 2: at least 60 %. 1: you finished. */
export function starsFor(st: AdvState): 1 | 2 | 3 {
  const { replies, firstTime } = firstTries(st);
  if (replies === 0 || firstTime === replies) return 3;
  return firstTime / replies >= 0.6 ? 2 : 1;
}

/** XP: 6 for finishing, 2 per star, 2 per bonus goal. */
export const ADVENTURE_BONUS_XP = 2;
export const adventureXp = (stars: number, bonus: number) => 6 + 2 * stars + ADVENTURE_BONUS_XP * bonus;

/** Reply options in a stable shuffled order (the fitting one isn't always first). */
export function optionOrder(options: AdvOption[], seed: number): AdvOption[] {
  const out = [...options];
  let h = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Content check: every node reachable from a hotspot chat, every `next` points at a node, every reply node has a
 * correct option, and every required goal can be completed. Returns a list of problems (empty = fine).
 */
export function checkAdventure(a: Adventure): string[] {
  const problems: string[] = [];
  const ids = new Set(a.nodes.map((n) => n.id));
  const goalIds = new Set(a.goals.map((g) => g.id));
  const reach = new Set<string>();
  const walk = (id: string) => {
    if (reach.has(id)) return;
    if (!ids.has(id)) return void problems.push(`missing node ${id}`);
    reach.add(id);
    for (const o of nodeById(a, id)!.options ?? []) if (o.next && o.tag !== 'off') walk(o.next);
  };
  for (const h of a.hotspots) {
    if (h.kind === 'talk' && !h.chats?.length) problems.push(`talk hotspot ${h.id} has no chats`);
    for (const c of h.chats ?? []) walk(c.start);
    for (const g of [...(h.done ?? []), ...(h.chats ?? []).flatMap((c) => [...(c.requires ?? []), ...(c.unless ?? [])])])
      if (!goalIds.has(g)) problems.push(`hotspot ${h.id} names unknown goal ${g}`);
  }
  for (const n of a.nodes) {
    if (!reach.has(n.id)) problems.push(`node ${n.id} is unreachable`);
    if (n.options?.length && !n.options.some((o) => o.tag === 'correct')) problems.push(`node ${n.id} has no correct option`);
    if (n.options && n.options.length > 0 && (n.options.length < 2 || n.options.length > 3)) problems.push(`node ${n.id} needs 2–3 options`);
    for (const o of n.options ?? []) {
      if (o.next && !ids.has(o.next)) problems.push(`node ${n.id} → missing ${o.next}`);
      if (o.tag === 'off' && !o.react) problems.push(`off option "${o.sl}" in ${n.id} has no reaction`);
      for (const g of o.done ?? []) if (!goalIds.has(g)) problems.push(`option "${o.sl}" names unknown goal ${g}`);
    }
  }
  const doable = new Set([...a.hotspots.flatMap((h) => h.done ?? []), ...a.nodes.flatMap((n) => (n.options ?? []).filter((o) => o.tag !== 'off').flatMap((o) => o.done ?? []))]);
  for (const g of a.goals) if (!doable.has(g.id)) problems.push(`goal ${g.id} can't be completed`);
  return problems;
}
