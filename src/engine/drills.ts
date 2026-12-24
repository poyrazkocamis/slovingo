/**
 * Sentence builder: practice that makes new sentences from patterns (content/patterns.ts) and words the learner
 * already knows, instead of replaying the course's fixed sentences. Per pattern:
 *   example card → fill in the slot form → build it from tiles → type it → "your turn" (any sentence that fits).
 */
import { GOOD, PATTERNS, expansions, fill, type Filler, type Pattern } from '../content/patterns';
import { VOCAB_BY_ID } from '../content/vocab';
import type { Word } from '../content/types';
import { tokenize } from '../lib/tokenize';
import { shuffle, type Rng } from './build';
import type { Exercise, GapOption } from './types';

/** A pattern is usable when its lesson is done and every slot has enough known fillers to choose from. */
const MIN_FILLERS = 3;

export const knownFillers = (slot: Filler[], learned: Set<string>) => slot.filter((x) => x.needs.every((id) => learned.has(id)));

export function unlockedPatterns(learned: Set<string>, doneLessons: Set<string>): Pattern[] {
  return PATTERNS.filter((p) => doneLessons.has(p.after) && p.slots.every((slot) => knownFillers(slot, learned).length >= MIN_FILLERS));
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Regular near forms of a noun, decoys that make you look at the ending: feminine -a (kava, kavo, kave, kavi),
 * neuter -o (mleko, mleka, mleku), masculine consonant (kruh, kruha, kruhu). Only used on fillers that give `nom`.
 */
export function nearForms(nom: string): string[] {
  if (nom.endsWith('a')) return ['a', 'o', 'e', 'i'].map((e) => nom.slice(0, -1) + e);
  if (nom.endsWith('o')) return ['o', 'a', 'u'].map((e) => nom.slice(0, -1) + e);
  return [nom, nom + 'a', nom + 'u'];
}

let n = 0;
const key = (k: string) => `drill-${k}-${++n}`;

function wordsOf(p: Pattern, picks: Filler[]): string[] {
  return Array.from(new Set([...p.frameWords, ...picks.flatMap((x) => x.needs)])).filter((id) => VOCAB_BY_ID[id]);
}

/** The example card: a filled-in sentence, with the frame explained. Not a new word (no SRS card of its own). */
function exampleCard(p: Pattern, picks: Filler[]): Exercise {
  const s = fill(p, picks);
  const word: Word = { id: `pattern:${p.id}`, sl: s.sl, en: s.en, pos: 'phrase', notes: p.note, verified: false };
  return { key: key('card'), kind: 'teach', word, badge: 'Sentence pattern', words: [] };
}

/** Fill in the blank on the slot form that changes (kavo, not kava), or on "good" agreeing with the gender. */
function gapFor(p: Pattern, picks: Filler[], rng: Rng): Exercise | null {
  const s = fill(p, picks);
  let right: string;
  let wrong: string[];
  if (p.sl.includes('{adj}') && picks[0].g) {
    right = GOOD[picks[0].g];
    wrong = Object.values(GOOD).filter((x) => x !== right);
  } else {
    const i = picks.findIndex((x) => x.nom && nearForms(x.nom).length > 1);
    if (i < 0) return null;
    right = picks[i].sl.split(' ').pop()!;
    wrong = nearForms(picks[i].nom!).filter((x) => x !== right).slice(0, 2);
  }
  // whole word, any case: the slot may be the capitalised first word ("Kavo in čaj, prosim.")
  const m = new RegExp(`(^|[\\s,])(${right})(?=[\\s,.!?]|$)`, 'i').exec(s.sl);
  if (!m || wrong.length < 2) return null;
  const at = m.index + m[1].length;
  const shown = (w: string) => (m[2][0] !== m[2][0].toLowerCase() ? cap(w) : w);
  right = shown(right);
  const options: GapOption[] = shuffle(
    [{ id: 'right', label: right, fills: [right] }, ...wrong.map((w, j) => ({ id: `w${j}`, label: shown(w), fills: [shown(w)] }))],
    rng,
  );
  return {
    key: key('gap'),
    kind: 'gap',
    title: 'Fill in the blank',
    parts: [s.sl.slice(0, at), s.sl.slice(at + right.length)],
    options,
    answerId: 'right',
    answerText: s.sl,
    meaning: s.en,
    words: wordsOf(p, picks),
  };
}

export function patternTiles(p: Pattern, picks: Filler[], pool: Filler[], rng: Rng): Exercise {
  const s = fill(p, picks);
  const answer = tokenize(s.sl);
  const lower = new Set(answer.map((t) => t.toLowerCase()));
  const decoys = new Set<string>();
  // near forms of the changing word first, then another filler from the same slot
  for (const x of picks) if (x.nom) for (const form of nearForms(x.nom)) if (!lower.has(form)) decoys.add(form);
  if (p.sl.includes('{adj}')) for (const g of Object.values(GOOD)) if (!lower.has(g)) decoys.add(g);
  for (const x of shuffle(pool, rng)) {
    if (decoys.size >= 3) break;
    for (const t of tokenize(x.sl)) if (!lower.has(t.toLowerCase())) decoys.add(t);
  }
  const tiles = shuffle([...answer, ...[...decoys].slice(0, 3)], rng).map((text, i) => ({ id: `t${i}`, text }));
  return { key: key('tiles'), kind: 'tiles', title: 'Build the sentence', prompt: s.en, promptLang: 'en', tiles, accepted: [s.sl, ...s.slAlts], words: wordsOf(p, picks) };
}

export function patternType(p: Pattern, picks: Filler[]): Exercise {
  const s = fill(p, picks);
  return { key: key('type'), kind: 'type', title: 'Write this in Slovenian', prompt: s.en, promptLang: 'en', accepted: [s.sl, ...s.slAlts], answerLang: 'sl', words: wordsOf(p, picks) };
}

/** Your turn: any sentence the pattern can make from words you know is right. */
function yourTurn(p: Pattern, slots: Filler[][], example: Filler[]): Exercise {
  const all = expansions(p, slots).flatMap((picks) => {
    const s = fill(p, picks);
    return [s.sl, ...s.slAlts];
  });
  const ex = fill(p, example).sl;
  // the example goes first: it is what the footer shows if the answer doesn't fit the pattern
  const accepted = [ex, ...all.filter((x) => x !== ex)];
  const hint = p.sl.replace(/\{\d\}/g, '…').replace('{adj}', '…');
  return {
    key: key('yours'),
    kind: 'type',
    title: 'Your turn: make your own',
    prompt: `${p.yourTurn} (${cap(hint)})`,
    promptLang: 'en',
    accepted,
    answerLang: 'sl',
    words: [...p.frameWords].filter((id) => VOCAB_BY_ID[id]),
  };
}

/** One block of exercises for a pattern. */
export function patternBlock(p: Pattern, learned: Set<string>, rng: Rng): Exercise[] {
  const slots = p.slots.map((slot) => knownFillers(slot, learned));
  const combos = shuffle(expansions(p, slots), rng);
  // the gap needs a filler whose ending changes: prefer one for the first sentences
  const changing = combos.filter((c) => p.sl.includes('{adj}') || c.some((x) => x.nom && nearForms(x.nom).length > 1));
  const a = changing[0] ?? combos[0];
  const rest = combos.filter((c) => c !== a);
  const b = rest[0] ?? a;
  const c = rest[1] ?? b;
  const pool = slots.flat();
  const out: (Exercise | null)[] = [exampleCard(p, a), gapFor(p, a, rng), patternTiles(p, b, pool, rng), patternType(p, c), yourTurn(p, slots, a)];
  return out.filter((e): e is Exercise => e !== null);
}

/**
 * Which patterns a session practises: never-practised ones first (newest first: it is what the learner just met in
 * lessons), then the ones practised longest ago. Ties are shuffled so sessions don't always look the same.
 */
export function pickPatterns(open: Pattern[], lastDone: Record<string, number>, n: number, rng: Rng): Pattern[] {
  const fresh = open.filter((p) => !lastDone[p.id]).reverse();
  const seen = shuffle(open.filter((p) => lastDone[p.id]), rng).sort((a, b) => lastDone[a.id] - lastDone[b.id]);
  return [...fresh, ...seen].slice(0, n);
}

/** A session: up to three unlocked patterns (see pickPatterns), one block each. */
export function buildDrill(
  learned: Set<string>,
  doneLessons: Set<string>,
  opts: { rng?: Rng; patterns?: number; lastDone?: Record<string, number> } = {},
): Exercise[] {
  const rng = opts.rng ?? Math.random;
  const open = unlockedPatterns(learned, doneLessons);
  return pickPatterns(open, opts.lastDone ?? {}, opts.patterns ?? 3, rng).flatMap((p) => patternBlock(p, learned, rng));
}

/** The pattern ids a built session practises (from its example cards). */
export const sessionPatterns = (exs: Exercise[]) => exs.flatMap((e) => (e.kind === 'teach' && e.word.id.startsWith('pattern:') ? [e.word.id.slice(8)] : []));
