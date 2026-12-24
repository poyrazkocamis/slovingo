/**
 * The four rounds of a lesson node. Same words every time (that is the point of repeating), but each round is a
 * different job, so no round plays like the one before it:
 *   0 Learn      the lesson itself (engine/build.ts)
 *   1 Listen     ears first: hear it, judge it, spell it, answer someone you can only hear
 *   2 Build      put it together: spell, fill, build, plus sentences you have never seen
 *   3 Real life  from memory: type it, say it, and answer the scene in your own words
 *
 * New material without new Slovenian: older sentences the learner has already built (`review`), and sentence
 * patterns filled with known words (`fresh`, content/patterns.ts). Nothing here asks for a word not taught yet.
 */
import { SENTENCES, SENTENCE_BY_ID } from '../content/sentences';
import { ALL_LESSONS } from '../content/units';
import { expansions, fill } from '../content/patterns';
import { VOCAB_BY_ID } from '../content/vocab';
import type { ExerciseSpec, Lesson } from '../content/types';
import { addNumbers, audioMatchable, canGap, knownByLesson, lessonSentences, resolveSpec, shuffle, spellable, type Rng } from './build';
import { knownFillers, patternTiles, patternType, unlockedPatterns } from './drills';
import { normalize } from '../lib/answer';
import type { Exercise } from './types';

let course: Set<string> | null = null;
const courseSentences = () => (course ??= new Set(SENTENCES.flatMap((s) => [s.sl, ...(s.slAlts ?? [])]).map(normalize)));

export type RoundKind = 'learn' | 'listen' | 'spot' | 'build' | 'life';

export interface RoundInfo {
  kind: RoundKind;
  name: string;
  /** what the round is about (map popover, results: "Next up: …") */
  blurb: string;
  /** Zlatko's shout on the way in */
  go: string;
}

const LEARN: RoundInfo = { kind: 'learn', name: 'Learn', blurb: 'Meet the new words.', go: 'Let’s go!' };
const LISTEN: RoundInfo = { kind: 'listen', name: 'Listen', blurb: 'Same words, by ear.', go: 'Ears on!' };
const SPOT: RoundInfo = { kind: 'spot', name: 'Spot it', blurb: 'Quick eyes: what is right, what is not?', go: 'Eyes open!' };
const BUILD: RoundInfo = { kind: 'build', name: 'Build', blurb: 'Make sentences you haven’t seen yet.', go: 'Let’s build!' };
const LIFE: RoundInfo = { kind: 'life', name: 'Real life', blurb: 'From memory, then a real chat.', go: 'Out you go!' };

/** `audio` false (no Slovenian voice, or "can't listen now"): the listening round becomes a spotting round. */
export function roundInfo(round: number, audio = true): RoundInfo {
  return [LEARN, audio ? LISTEN : SPOT, BUILD, LIFE][Math.min(3, Math.max(0, round))];
}

/** Longest practice round (round 1+), before the interleaved review word. */
export const ROUND_LEN = 12;
/** Rounds aim for at least this many exercises (tiny lessons are topped up with their own words). */
export const ROUND_MIN = 9;

const isTalk = (e: ExerciseSpec): e is Extract<ExerciseSpec, { type: 'dialogue' }> => e.type === 'dialogue';
const builds = (e: ExerciseSpec) => (e.type === 'tiles' || e.type === 'type') && e.dir === 'en-sl' && !!e.sentence;
/** Sentences a lesson has the learner build or write in Slovenian. */
const builtIn = (l: Lesson) => Array.from(new Set(l.exercises.filter(builds).map((e) => (e as { sentence: string }).sentence))).filter((id) => SENTENCE_BY_ID[id]);

/** Sentences built in earlier lessons, nearest first (ones sharing a word with this lesson before that). */
export function olderSentences(lesson: Lesson, rng: Rng): string[] {
  const at = ALL_LESSONS.findIndex((l) => l.id === lesson.id);
  const own = new Set(lessonSentences(lesson));
  const mine = new Set(lesson.newWords);
  const out: string[] = [];
  for (let i = at - 1; i >= 0 && out.length < 14; i--) for (const id of builtIn(ALL_LESSONS[i])) if (!own.has(id) && !out.includes(id)) out.push(id);
  const shares = (id: string) => Number(SENTENCE_BY_ID[id].words.some((w) => mine.has(w)));
  return shuffle(out, rng).sort((a, b) => shares(b) - shares(a));
}

/** Brand-new sentences from the patterns open by this lesson, the lesson's own words first. */
function freshSentences(lesson: Lesson, rng: Rng, n: number, as: 'tiles' | 'type'): Exercise[] {
  const learned = knownByLesson(lesson.id);
  const at = ALL_LESSONS.findIndex((l) => l.id === lesson.id);
  const done = new Set(ALL_LESSONS.slice(0, at + 1).map((l) => l.id));
  const mine = new Set(lesson.newWords);
  const all = unlockedPatterns(learned, done).flatMap((p) => {
    const slots = p.slots.map((slot) => knownFillers(slot, learned));
    // really new: not a sentence the course already has
    const combos = shuffle(expansions(p, slots), rng).filter((c) => !courseSentences().has(normalize(fill(p, c).sl)));
    const hit = combos.find((c) => c.some((x) => x.needs.some((id) => mine.has(id))));
    return combos.length ? [{ p, picks: hit ?? combos[0], own: !!hit || p.frameWords.some((id) => mine.has(id)), pool: slots.flat() }] : [];
  });
  return shuffle(all, rng)
    .sort((a, b) => Number(b.own) - Number(a.own))
    .slice(0, n)
    .map((x) => ({ ...(as === 'tiles' ? patternTiles(x.p, x.picks, x.pool, rng) : patternType(x.p, x.picks)), fresh: true }));
}

export function buildRound(lesson: Lesson, round: number, opts: { rng?: Rng; audio?: boolean; speak?: boolean } = {}): Exercise[] {
  const rng = opts.rng ?? Math.random;
  const audio = opts.audio !== false;
  const out: Exercise[] = [];
  const words = shuffle(lesson.newWords.filter((id) => VOCAB_BY_ID[id]), rng);
  const spelled = new Set<string>();
  // hand out words in turn; one that was just spelled waits, so a round doesn't ask the same word twice in a row
  let at = 0;
  const word = () => {
    for (let k = 0; k < words.length; k++) {
      const id = words[(at + k) % words.length];
      if (spelled.has(id) && words.some((x) => !spelled.has(x))) continue;
      at += k + 1;
      return id;
    }
    return undefined;
  };
  const nextSpell = () => {
    const id = words.find((w) => !spelled.has(w) && spellable(w));
    if (id) spelled.add(id);
    return id;
  };
  const own = shuffle(lessonSentences(lesson).filter((id) => SENTENCE_BY_ID[id]), rng);
  const built = shuffle(builtIn(lesson), rng);
  const old = olderSentences(lesson, rng);
  const talks = lesson.exercises.filter(isTalk);

  const add = (spec: ExerciseSpec | null | undefined | false, extra?: Partial<Exercise>) => {
    if (!spec) return;
    const ex = resolveSpec(spec, lesson.id, rng);
    // two words can share one English ("How are you" is kako si and kako ste): never ask the same thing twice
    if (ex && !out.some((e) => sameTask(e, ex))) out.push(extra ? ({ ...ex, ...extra } as Exercise) : ex);
  };
  const w = (make: (id: string) => ExerciseSpec) => {
    const id = word();
    if (id) add(make(id));
  };
  const s = (list: string[], i: number, make: (id: string) => ExerciseSpec, extra?: Partial<Exercise>) => list[i] && add(make(list[i]), extra);
  const spell = (hear = false) => {
    const id = nextSpell();
    if (id) add({ type: 'spell', word: id, hear: hear || undefined });
  };
  const gap = (blanks: 1 | 2, pool: string[]) => {
    const id = pool.find((x) => canGap(SENTENCE_BY_ID[x], blanks));
    if (id) add({ type: blanks === 2 ? 'gap2' : 'gap', sentence: id });
    return id;
  };
  const pairs = shuffle(words, rng).slice(0, 4);

  if (round === 1) {
    w((id) => ({ type: 'judge', word: id, hear: audio || undefined }));
    if (audio) {
      const heard = pairs.filter(audioMatchable);
      add(heard.length >= 3 ? { type: 'matchAudio', words: heard } : pairs.length >= 3 && { type: 'match', words: pairs });
      w((id) => ({ type: 'listen', word: id }));
      s(own, 0, (id) => ({ type: 'judge', sentence: id, hear: true }));
      spell(true);
      s(own, 1, (id) => ({ type: 'hearTiles', sentence: id }));
      w((id) => ({ type: 'dictation', word: id }));
      s(old, 0, (id) => ({ type: 'hearTiles', sentence: id }), { review: true });
      s(own, 2, (id) => ({ type: 'listen', sentence: id }));
      if (opts.speak) s(own.filter((id) => SENTENCE_BY_ID[id].sl.split(/\s+/).length <= 6), 0, (id) => ({ type: 'speak', sentence: id }));
    } else {
      if (pairs.length >= 3) add({ type: 'match', words: pairs });
      s(own, 0, (id) => ({ type: 'judge', sentence: id }));
      w((id) => ({ type: 'meaning', word: id }));
      s(own, 1, (id) => ({ type: 'tiles', sentence: id, dir: 'sl-en' }));
      spell();
      s(old, 0, (id) => ({ type: 'judge', sentence: id }), { review: true });
      gap(1, own);
      s(old, 1, (id) => ({ type: 'tiles', sentence: id, dir: 'sl-en' }), { review: true });
      s(own, 2, (id) => ({ type: 'judge', sentence: id }));
    }
    if (talks[0]) add({ ...talks[0], mode: audio ? 'listen' : undefined });
  } else if (round === 2) {
    spell();
    const g = gap(1, own);
    s(built, 0, (id) => ({ type: 'tiles', sentence: id, dir: 'en-sl' }));
    w((id) => ({ type: 'type', word: id, dir: 'en-sl' }));
    const fresh = freshSentences(lesson, rng, 3, 'tiles');
    if (fresh[0]) out.push(fresh[0]);
    spell();
    gap(2, own.filter((id) => id !== g));
    s(old, 0, (id) => ({ type: 'tiles', sentence: id, dir: 'en-sl' }), { review: true });
    if (fresh[1]) out.push(fresh[1]);
    s(built, 1, (id) => ({ type: 'tiles', sentence: id, dir: 'en-sl' }));
    if (!fresh.length) s(old, 1, (id) => ({ type: 'tiles', sentence: id, dir: 'en-sl' }), { review: true });
    if (fresh[2]) out.push(fresh[2]);
  } else {
    w((id) => ({ type: 'type', word: id, dir: 'en-sl' }));
    s(own, 0, (id) => ({ type: 'judge', sentence: id }));
    w((id) => ({ type: 'type', word: id, dir: 'en-sl' }));
    s(built, 0, (id) => ({ type: 'type', sentence: id, dir: 'en-sl' }));
    if (audio) s(own, 1, (id) => ({ type: 'dictation', sentence: id }));
    else s(own, 1, (id) => ({ type: 'type', sentence: id, dir: 'sl-en' }));
    const fresh = freshSentences(lesson, rng, 1, 'type')[0];
    if (fresh) out.push(fresh);
    w((id) => ({ type: 'type', word: id, dir: 'en-sl' }));
    s(old, 0, (id) => ({ type: 'type', sentence: id, dir: 'en-sl' }), { review: true });
    s(own, 2, (id) => ({ type: 'type', sentence: id, dir: 'sl-en' }));
    if (opts.speak) s(own.filter((id) => SENTENCE_BY_ID[id].sl.split(/\s+/).length <= 6), 0, (id) => ({ type: 'speak', sentence: id }));
    const talk = talks[talks.length - 1];
    if (talk) add({ ...talk, mode: 'build' });
  }

  // numbers lessons: write a digit or a price in the building and real-life rounds
  if (round >= 2) {
    const nums: ExerciseSpec[] = [];
    addNumbers(nums, lesson, rng);
    const spec = nums[round === 2 ? 0 : nums.length - 1];
    if (spec) {
      const ex = resolveSpec(spec, lesson.id, rng);
      if (ex) out.splice(Math.min(3, out.length), 0, ex);
    }
  }

  // every new word turns up at least once; short lessons are topped up to a proper length
  const finale = out.length && out[out.length - 1].kind === 'dialogue' ? out.pop()! : null;
  const room = () => ROUND_LEN - out.length - (finale ? 1 : 0);
  const top = (id: string, n: number): ExerciseSpec => {
    const kinds: ExerciseSpec[] =
      round === 1
        ? audio
          ? [{ type: 'dictation', word: id }, { type: 'listen', word: id }, { type: 'judge', word: id, hear: true }]
          : [{ type: 'judge', word: id }, { type: 'meaning', word: id }, { type: 'type', word: id, dir: 'sl-en' }]
        : round === 2
          ? [spellable(id) && !spelled.has(id) && out.filter((e) => e.kind === 'spell').length < 3 ? { type: 'spell', word: id } : { type: 'type', word: id, dir: 'en-sl' }, { type: 'judge', word: id }, { type: 'type', word: id, dir: 'en-sl' }]
          : [{ type: 'type', word: id, dir: 'en-sl' }, { type: 'judge', word: id }, { type: 'spell', word: id }];
    return kinds[n % kinds.length];
  };
  const seen = (id: string) => out.some((e) => e.words.includes(id));
  for (const id of words)
    for (let n = 0; n < 3 && !seen(id) && room() > 0; n++) {
      const ex = resolveSpec(top(id, n), lesson.id, rng);
      if (ex && !out.some((e) => sameTask(e, ex))) insertSpread(out, ex);
    }
  for (let i = 0; out.length + (finale ? 1 : 0) < ROUND_MIN && i < words.length * 2; i++) {
    const ex = resolveSpec(top(words[i % words.length], 1 + Math.floor(i / words.length)), lesson.id, rng);
    if (ex && !out.some((e) => sameTask(e, ex))) insertSpread(out, ex);
  }
  while (out.length + (finale ? 1 : 0) > ROUND_LEN) out.splice(out.length - 2, 1);
  if (finale) out.push(finale);
  return out;
}

/** Puts a top-up exercise in the middle, away from another one of its kind when it can. */
function insertSpread(out: Exercise[], ex: Exercise) {
  for (let k = 0; k < out.length; k++) {
    const at = 1 + ((Math.floor(out.length / 2) + k) % Math.max(1, out.length));
    if (out[at - 1]?.kind !== ex.kind && out[at]?.kind !== ex.kind) return void out.splice(at, 0, ex);
  }
  out.push(ex);
}

/** What an exercise asks, for "is this the same task again?" checks (also used by the tests). */
export function taskKey(e: Exercise): string {
  const ask =
    'pairs' in e ? 'pairs'
    : e.kind === 'dialogue' ? `${e.mode ?? 'pick'}:${e.prompt}`
    : e.kind === 'tiles' || e.kind === 'type' ? `${e.promptLang}:${e.audioOnly ? 'ear' : ''}:${e.prompt || e.speak}`
    : e.kind === 'judge' ? `${e.audioOnly ? 'ear' : ''}:${e.sl}`
    : e.kind === 'spell' ? `${e.audioOnly ? 'ear' : ''}:${e.accepted[0]}`
    : e.kind === 'choice' ? e.prompt
    : e.kind === 'listen' ? e.speak
    : e.kind === 'speak' ? e.text
    : e.kind === 'number' ? e.display
    : e.kind === 'gap' || e.kind === 'gap2' ? e.parts.join('_')
    : e.key;
  return `${e.kind}|${ask}`;
}
const sameTask = (a: Exercise, b: Exercise) => taskKey(a) === taskKey(b);
