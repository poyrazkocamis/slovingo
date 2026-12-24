/**
 * Turns content specs into concrete, shuffled exercises for a session.
 * Pure + rng-injectable so it can be unit tested.
 */
import { VOCAB, VOCAB_BY_ID } from '../content/vocab';
import { SENTENCES, SENTENCE_BY_ID } from '../content/sentences';
import { LESSON_BY_ID, UNITS, unitOfLesson } from '../content/units';
import { TIP_BY_ID } from '../content/tips';
import { weakestConcept, type SrsCard } from '../lib/srs';
import type { ExerciseSpec, Lesson, Sentence, Unit, Word } from '../content/types';
import type { Exercise, Option } from './types';
import { NUMBER_VALUES, digitItem, isPriceable, priceItem } from '../content/numbers';
import { hasClip } from '../lib/clips';
import { buildRound } from './rounds';

export type Rng = () => number;

export function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

import { tokenize } from '../lib/tokenize';
import { normalize, stripDiacritics } from '../lib/answer';
export { tokenize };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function wordsForLesson(lessonId: string | null): Word[] {
  if (!lessonId) return VOCAB;
  const unit = unitOfLesson(lessonId);
  const ids = new Set(unit?.lessons.flatMap((l) => l.newWords) ?? []);
  return VOCAB.filter((w) => ids.has(w.id));
}

const MEANINGS = new Map<Word, { all: string[]; main: string; sl: string }>();
const meaningsOf = (w: Word) => {
  let m = MEANINGS.get(w);
  if (!m) MEANINGS.set(w, (m = { all: [w.en, ...(w.enAlts ?? [])].map(normalize), main: normalize(w.en), sl: w.sl.toLowerCase() }));
  return m;
};
const meanings = (w: Word) => meaningsOf(w).all;
/**
 * Would these two words make a question with two right answers? True when one's main English is an accepted
 * meaning of the other: živjo (hi; also hello) vs zdravo (hello), kako si vs kako ste (both "how are you").
 */
export function meaningClash(a: Word, b: Word): boolean {
  const ma = meaningsOf(a);
  const mb = meaningsOf(b);
  return ma.sl === mb.sl || ma.all.includes(mb.main) || mb.all.includes(ma.main);
}

/** Every Slovenian form a learner may write for an English prompt: the word itself plus any word that also means it. */
function acceptedSlFor(w: Word): string[] {
  const prompt = normalize(w.en);
  const others = VOCAB.filter((o) => o.id !== w.id && meanings(o).includes(prompt)).flatMap(acceptedSl);
  return [...new Set([...acceptedSl(w), ...others])];
}

/** Pick n distractor words for `target`, preferring the given pool, same picture-ness and part of speech. */
function distractors(target: Word, pool: Word[], n: number, rng: Rng, needPic: boolean): Word[] {
  const ok = (w: Word) => w.id !== target.id && !meaningClash(w, target) && (!needPic || !!w.pic);
  const ranked = [
    ...shuffle(pool.filter((w) => ok(w) && w.pos === target.pos), rng),
    ...shuffle(pool.filter((w) => ok(w) && w.pos !== target.pos), rng),
    ...shuffle(VOCAB.filter((w) => ok(w) && w.pos === target.pos), rng),
    ...shuffle(VOCAB.filter(ok), rng),
  ];
  const out: Word[] = [];
  for (const w of ranked) {
    if (out.length >= n) break; // the shuffles above already ran, so stopping early doesn't change the picks
    if (!out.some((o) => o.id === w.id || meaningClash(o, w))) out.push(w);
  }
  return out;
}

const acceptedSl = (w: Word) => [w.sl, ...(w.slAlts ?? [])];
const acceptedEn = (w: Word) => [w.en, ...(w.enAlts ?? [])];
const acceptedS = (s: Sentence, lang: 'sl' | 'en') => (lang === 'sl' ? [s.sl, ...(s.slAlts ?? [])] : [s.en, ...(s.enAlts ?? [])]);
/**
 * What you may write after hearing (or reading aloud) the sentence: only spellings of the same words
 * ("na svidenje" for "nasvidenje"), never another valid sentence (hearing "Kako si?" doesn't make "Kako ste?" right).
 */
const squash = (t: string) => normalize(t).replace(/ /g, '');
const heardS = (s: Sentence) => [s.sl, ...(s.slAlts ?? []).filter((a) => squash(a) === squash(s.sl))];

/** Same stem, different ending (kava/kavo, dober/dobro): the decoys that make you listen to endings. */
export function isNearForm(a: string, b: string): boolean {
  a = a.toLowerCase();
  b = b.toLowerCase();
  if (a === b || Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 2) return false;
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  return p >= 3 && p >= Math.min(a.length, b.length) - 2;
}

/* ───────────── fill in the blank ───────────── */

/** Endings a Slovenian A1 form can differ by (case, number, person). */
const GAP_ENDS = new Set(['', 'a', 'e', 'i', 'o', 'u', 'm', 'š', 'v', 'h', 'em', 'om', 'ih', 'ov', 'ev', 'mo', 'te', 'ta', 'va', 'ma', 'ka', 'ki', 'ko', 'ga']);

/**
 * Stricter near-form for gap distractors: same stem and only the ending differs (kava/kavo, imam/imaš, dober/dobro).
 * isNearForm alone also pairs unrelated words that share a few letters (stane/stara, živjo/živim, dan/danes).
 */
export function isEndingVariant(a: string, b: string): boolean {
  a = a.toLowerCase();
  b = b.toLowerCase();
  if (!isNearForm(a, b)) return false;
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  const ta = a.slice(p);
  const tb = b.slice(p);
  if (GAP_ENDS.has(ta) && GAP_ENDS.has(tb)) return true;
  // fleeting e: dob-er / dob-ro, dob-ra
  return (ta === 'er' && /^r[aeiou]?$/.test(tb)) || (tb === 'er' && /^r[aeiou]?$/.test(ta));
}

let gapCorpus: string[] | null = null;
/** Every Slovenian word form the course uses (sentences + single-word vocabulary), lower-cased. */
function slCorpus(): string[] {
  if (gapCorpus) return gapCorpus;
  const set = new Set<string>();
  const add = (text: string) => {
    for (const m of text.matchAll(/\p{L}+/gu)) set.add(m[0].toLowerCase());
  };
  for (const s of SENTENCES) [s.sl, ...(s.slAlts ?? [])].forEach(add);
  for (const w of VOCAB) for (const f of [w.sl, ...(w.slAlts ?? [])]) if (!f.includes(' ')) add(f);
  gapCorpus = [...set];
  return gapCorpus;
}

let plainForms: Set<string> | null = null;
/**
 * Is this token a real Slovenian word form (course corpus or a regular noun form), compared without accents?
 * The answer checker uses it so that "Eno kava" for "Eno kavo" is a mistake, not a typo.
 */
export function isSloveneForm(token: string): boolean {
  if (!plainForms) {
    const nounForms = VOCAB.filter((w) => w.pos === 'noun' && !w.sl.includes(' ')).flatMap((w) => paradigmForms(w.sl));
    plainForms = new Set([...slCorpus(), ...nounForms].map((w) => stripDiacritics(w.toLowerCase())));
  }
  return plainForms.has(stripDiacritics(token.toLowerCase()));
}

/**
 * Regular forms of a feminine -a or neuter -o noun from the vocabulary (kava → kava/kavo/kave/kavi).
 * These paradigms have no exceptions at A1, so the forms are always real words. Used to top up distractors
 * when the course itself only contains one other form.
 */
function paradigmForms(token: string): string[] {
  const t = token.toLowerCase();
  for (const w of VOCAB) {
    if (w.pos !== 'noun' || w.sl.includes(' ')) continue;
    const base = w.sl.toLowerCase();
    const ends = w.gender === 'f' && base.endsWith('a') ? ['a', 'o', 'e', 'i'] : w.gender === 'n' && base.endsWith('o') ? ['o', 'a', 'u'] : null;
    if (!ends) continue;
    const forms = ends.map((e) => base.slice(0, -1) + e);
    if (forms.includes(t)) return forms;
  }
  return [];
}

const matchCase = (like: string, w: string) => (like[0] === like[0].toUpperCase() ? cap(w) : w);
const normSl = (t: string) => t.toLowerCase().replace(/[.,!?:;]/g, '').replace(/\s+/g, ' ').trim();

/** The words of a sentence with their positions (letters only, punctuation stays in the text around them). */
function wordSpans(text: string): { text: string; at: number }[] {
  return [...text.matchAll(/\p{L}+/gu)].map((m) => ({ text: m[0], at: m.index ?? 0 }));
}

function fillSentence(s: Sentence, idx: number[], fills: string[]): string {
  const spans = wordSpans(s.sl);
  let out = s.sl;
  // right to left so earlier positions stay valid
  [...idx.map((i, k) => [i, k] as const)].sort((x, y) => y[0] - x[0]).forEach(([i, k]) => {
    const sp = spans[i];
    out = out.slice(0, sp.at) + fills[k] + out.slice(sp.at + sp.text.length);
  });
  return out;
}

let gapBank: { verbs: Set<string>; advs: Set<string>; sentences: Set<string> } | null = null;
/** Verb and adverb forms from the vocabulary, and every Slovenian sentence the course has (normalised). */
function bank() {
  if (gapBank) return gapBank;
  const forms = (pos: Word['pos']) => new Set(VOCAB.filter((w) => w.pos === pos).flatMap((w) => [w.sl, ...(w.slAlts ?? [])]).filter((f) => !f.includes(' ')).map((f) => f.toLowerCase()));
  gapBank = { verbs: forms('verb'), advs: forms('adv'), sentences: new Set(SENTENCES.flatMap((s) => acceptedS(s, 'sl')).map(normSl)) };
  return gapBank;
}

/**
 * A filling is wrong only if the result isn't one of the sentence's accepted Slovenian versions (rad/rada both fit)
 * and isn't another sentence of the course either (Govoriš / Govorite angleško?).
 */
function isWrongFill(s: Sentence, idx: number[], fills: string[]): boolean {
  const filled = normSl(fillSentence(s, idx, fills));
  return !acceptedS(s, 'sl').some((a) => normSl(a) === filled) && !bank().sentences.has(filled);
}

/** Subjects that pin down a verb's person, so a verb blank right after one has a single right answer. */
const SUBJECTS = new Set(['jaz', 'ti', 'on', 'ona', 'ono', 'mi', 'vi', 'oni', 'one', 'midva', 'midve', 'vidva', 'onadva', 'nika', 'luka', 'gregor', 'marta', 'zlatko']);

/** Near-form distractors for one word of a sentence (corpus forms first, then regular paradigm forms). Deterministic. */
function nearFormsAt(s: Sentence, index: number): string[] {
  const sp = wordSpans(s.sl)[index];
  const t = sp.text.toLowerCase();
  if (t.length < 3) return [];
  const corpus = slCorpus().filter((x) => isEndingVariant(t, x));
  const extra = paradigmForms(t).filter((x) => x !== t && !corpus.includes(x));
  return [...corpus, ...extra].map((x) => matchCase(sp.text, x)).filter((x) => isWrongFill(s, [index], [x]));
}

/**
 * Words the engine may blank, with their distractors. Skipped, because another option would also be right:
 * adverbs (Zelo dobro / dobra), and verbs unless a subject comes right before them (Slovenian drops the
 * pronoun, so Imam ključ and Imaš ključ are both fine; Nika ima / imaš is not).
 */
export function gapCandidates(s: Sentence): { index: number; word: string; wrong: string[] }[] {
  const spans = wordSpans(s.sl);
  const { verbs, advs } = bank();
  return spans
    .map((sp, index) => {
      const t = sp.text.toLowerCase();
      const wrong = nearFormsAt(s, index);
      const verb = verbs.has(t) || wrong.some((w) => verbs.has(w.toLowerCase()));
      const pinned = index > 0 && SUBJECTS.has(spans[index - 1].text.toLowerCase());
      if (advs.has(t) || (verb && !pinned)) return { index, word: sp.text, wrong: [] };
      return { index, word: sp.text, wrong };
    })
    .filter((c) => c.wrong.length > 0);
}

/** Can this sentence make a gap (1 blank, 2 near-form distractors) or a gap2 (2 blanks with a distractor each)? */
export function canGap(s: Sentence, blanks: 1 | 2): boolean {
  const c = gapCandidates(s);
  return blanks === 1 ? c.some((x) => x.wrong.length >= 2) : c.length >= 2;
}

function resolveGap(spec: Extract<ExerciseSpec, { type: 'gap' | 'gap2' }>, rng: Rng): Exercise | null {
  const s = SENTENCE_BY_ID[spec.sentence];
  if (!s) return null;
  const spans = wordSpans(s.sl);
  const cands = gapCandidates(s);
  const find = (w: string) => spans.findIndex((sp) => sp.text.toLowerCase() === w.toLowerCase());
  const two = spec.type === 'gap2';

  // which words to blank
  let idx: number[];
  if (spec.type === 'gap' && spec.gap) idx = [find(spec.gap)];
  else if (spec.type === 'gap2' && spec.gaps) idx = spec.gaps.map(find);
  else {
    const pool = two ? cands : cands.filter((c) => c.wrong.length >= 2);
    if (pool.length < (two ? 2 : 1)) return null;
    idx = shuffle(pool, rng)
      .slice(0, two ? 2 : 1)
      .map((c) => c.index)
      .sort((a, b) => a - b);
  }
  if (idx.some((i) => i < 0)) return null;
  const answer = idx.map((i) => spans[i].text);
  // authored blanks get their near-forms even where the engine wouldn't pick that word itself
  const authored = spec.type === 'gap' ? !!spec.gap : !!spec.gaps;
  const near = (i: number) => shuffle(authored ? nearFormsAt(s, i) : (cands.find((c) => c.index === i)?.wrong ?? []), rng);

  // wrong fillings: authored ones, else near-forms (for two blanks: one blank wrong at a time, then both)
  let wrongs: string[][];
  if (spec.type === 'gap' && spec.wrong) wrongs = spec.wrong.map((w) => [w]);
  else if (spec.type === 'gap2' && spec.wrong) wrongs = spec.wrong.map((p) => [...p]);
  else if (!two) wrongs = near(idx[0]).map((w) => [w]);
  else {
    const [a, b] = [near(idx[0]), near(idx[1])];
    wrongs = [
      ...(a[0] ? [[a[0], answer[1]]] : []),
      ...(b[0] ? [[answer[0], b[0]]] : []),
      ...(a[0] && b[0] ? [[a[0], b[0]]] : []),
      ...(a[1] ? [[a[1], answer[1]]] : []),
      ...(b[1] ? [[answer[0], b[1]]] : []),
    ];
  }
  const seen = new Set([answer.join('|').toLowerCase()]);
  const picked: string[][] = [];
  for (const w of wrongs) {
    const k = w.join('|').toLowerCase();
    if (w.length !== idx.length || seen.has(k) || !isWrongFill(s, idx, w)) continue;
    seen.add(k);
    picked.push(w);
    if (picked.length === 2) break;
  }
  if (picked.length < 2) return null;

  const options = shuffle(
    [
      { id: 'right', fills: answer },
      ...picked.map((fills, i) => ({ id: `w${i}`, fills })),
    ],
    rng,
  ).map((o) => ({ ...o, label: o.fills.join(' … ') }));
  const parts: string[] = [];
  let from = 0;
  for (const i of idx) {
    parts.push(s.sl.slice(from, spans[i].at));
    from = spans[i].at + spans[i].text.length;
  }
  parts.push(s.sl.slice(from));
  return {
    key: nextKey(spec.type),
    kind: spec.type,
    title: two ? 'Fill in the blanks' : 'Fill in the blank',
    parts,
    options,
    answerId: 'right',
    answerText: s.sl,
    words: s.words,
    meaning: s.en,
  };
}

function sentenceDistractorTokens(s: Sentence, lang: 'sl' | 'en', n: number, rng: Rng): string[] {
  const answerTokens = tokenize(lang === 'sl' ? s.sl : s.en);
  const answer = new Set(answerTokens.map((t) => t.toLowerCase()));
  const all = new Set<string>();
  for (const other of SENTENCES) if (other.id !== s.id) for (const t of tokenize(lang === 'sl' ? other.sl : other.en)) if (!answer.has(t.toLowerCase())) all.add(t);
  if (lang === 'sl') for (const w of VOCAB) if (!w.sl.includes(' ') && !answer.has(w.sl.toLowerCase())) all.add(w.sl.toLowerCase());
  // Slovenian: up to two near-forms of answer words first, then random fillers
  const near = lang === 'sl' ? shuffle([...all].filter((t) => answerTokens.some((a) => isNearForm(a, t))), rng).slice(0, 2) : [];
  const rest = shuffle([...all].filter((t) => !near.includes(t)), rng);
  return [...near, ...rest].slice(0, n);
}

/* ───────────── right or wrong, spelling, building a reply ───────────── */

const plainEn = (t: string) => normalize(t.replace(/\(.*?\)/g, ''));

/**
 * An English meaning a sentence clearly does NOT have, for "right or wrong": a wrong option written for it in the
 * course, else the English of another sentence. Each of the two must have a word the other hasn't (and no pair of
 * those may share a meaning), so ti/vi or živjo/zdravo twins never count as wrong.
 */
export function falseMeaning(s: Sentence, lessonId: string | null, rng: Rng): string | undefined {
  const right = new Set(acceptedS(s, 'en').map(plainEn));
  for (const u of UNITS)
    for (const l of u.lessons)
      for (const e of l.exercises)
        if (e.type === 'choose' && e.sentence === s.id && e.dir === 'sl-en') {
          const ok = e.wrong.filter((w) => !right.has(plainEn(w)));
          if (ok.length) return shuffle(ok, rng)[0];
        }
  const known = lessonId ? knownByLesson(lessonId) : null;
  // "I am a student" is not false for "I am a student too": the claim has to say something the sentence doesn't
  const said = new Set([...right].flatMap((r) => r.split(' ')));
  const adds = (o: Sentence) => plainEn(o.en).split(' ').some((x) => !said.has(x));
  const differs = (o: Sentence) => {
    const mine = s.words.filter((w) => !o.words.includes(w)).map((id) => VOCAB_BY_ID[id]).filter(Boolean);
    const theirs = o.words.filter((w) => !s.words.includes(w)).map((id) => VOCAB_BY_ID[id]).filter(Boolean);
    return mine.length > 0 && theirs.length > 0 && !mine.some((a) => theirs.some((b) => meaningClash(a, b)));
  };
  const pool = SENTENCES.filter((o) => o.id !== s.id && !acceptedS(o, 'en').some((e) => right.has(plainEn(e))) && adds(o) && differs(o) && (!known || o.words.every((w) => known.has(w))));
  const size = (t: string) => t.split(/\s+/).length;
  // the tempting ones first: same shape (question or not, about as long) and a word in common
  const score = (o: Sentence) => Number(o.words.some((w) => s.words.includes(w))) * 2 + Number(o.en.endsWith('?') === s.en.endsWith('?')) * 2 - Math.abs(size(o.en) - size(s.en));
  return shuffle(pool, rng).sort((a, b) => score(b) - score(a))[0]?.en;
}

/** Words worth spelling with letter tiles: one word, 3 to 9 letters. */
export const spellable = (id: string) => /^\p{Ll}{3,9}$/u.test(VOCAB_BY_ID[id]?.sl ?? '');

const LETTER_TWINS: Record<string, string> = { č: 'c', š: 's', ž: 'z', c: 'č', s: 'š', z: 'ž', v: 'u', u: 'v', j: 'i', i: 'j', a: 'o', o: 'a', e: 'i', d: 't', t: 'd', b: 'p', p: 'b', g: 'k', k: 'g', m: 'n', n: 'm' };
/** Letters that don't belong: the ones people mix up with a letter of the word, its accents first. */
function letterDecoys(word: string, n: number, rng: Rng): string[] {
  const have = new Set(word);
  const twins = (ls: string[]) => shuffle([...new Set(ls.map((l) => LETTER_TWINS[l]).filter((l) => l && !have.has(l)))], rng);
  const accents = twins([...word].filter((l) => 'čšž'.includes(l)));
  return [...accents, ...twins([...word]).filter((l) => !accents.includes(l))].slice(0, n);
}

/** Longest reply the learner builds from tiles; anything longer stays a pick. */
const MAX_REPLY_TILES = 8;
function replyTiles(options: string[], rng: Rng): Partial<Extract<Exercise, { kind: 'dialogue' }>> {
  const right = tokenize(options[0]);
  if (right.length < 2 || right.length > MAX_REPLY_TILES) return {};
  const have = new Set(right.map((t) => t.toLowerCase()));
  const extra = [...new Set(options.slice(1).flatMap(tokenize))].filter((t) => !have.has(t.toLowerCase()));
  const tiles = shuffle([...right, ...shuffle(extra, rng).slice(0, 3)], rng).map((text, i) => ({ id: `t${i}`, text }));
  const twin = SENTENCES.find((s) => normalize(s.sl) === normalize(options[0]));
  return { mode: 'build', tiles, accepted: [options[0], ...(twin?.slAlts ?? [])] };
}

let keySeq = 0;
const nextKey = (p: string) => `${p}-${++keySeq}`;

export function resolveSpec(spec: ExerciseSpec, lessonId: string | null, rng: Rng): Exercise | null {
  const pool = wordsForLesson(lessonId);
  switch (spec.type) {
    case 'teach': {
      const word = VOCAB_BY_ID[spec.word];
      return word ? { key: nextKey('teach'), kind: 'teach', word, words: [] } : null;
    }
    case 'pick': {
      const w = VOCAB_BY_ID[spec.word];
      if (!w) return null;
      const usePics = !!w.pic;
      const opts = shuffle([w, ...distractors(w, pool, usePics ? 3 : 3, rng, usePics)], rng);
      return {
        key: nextKey('pick'),
        kind: 'choice',
        title: 'Select the correct word',
        prompt: `Which one is “${w.en}”?`,
        options: opts.map((o) => ({ id: o.id, label: o.sl, pic: usePics ? o.pic : undefined, speak: o.sl, gloss: o.en })),
        answerId: w.id,
        answerText: w.sl,
        layout: usePics ? 'cards' : 'list',
        words: [w.id],
        meaning: cap(w.en),
      };
    }
    case 'meaning': {
      const w = VOCAB_BY_ID[spec.word];
      if (!w) return null;
      const opts = shuffle([w, ...distractors(w, pool, 2, rng, false)], rng);
      return {
        key: nextKey('meaning'),
        kind: 'choice',
        title: 'What does this mean?',
        prompt: cap(w.sl),
        speak: w.sl,
        options: opts.map((o) => ({ id: o.id, label: cap(o.en), gloss: o.sl })),
        answerId: w.id,
        answerText: cap(w.en),
        layout: 'list',
        words: [w.id],
      };
    }
    case 'choose': {
      const s = SENTENCE_BY_ID[spec.sentence];
      if (!s) return null;
      const right = spec.dir === 'sl-en' ? s.en : s.sl;
      const options: Option[] = shuffle(
        [{ id: 'right', label: right }, ...spec.wrong.map((label, i) => ({ id: `w${i}`, label }))],
        rng,
      ).map((o) => (spec.dir === 'en-sl' ? { ...o, speak: o.label } : o));
      return {
        key: nextKey('choose'),
        kind: 'choice',
        title: 'Choose the correct translation',
        prompt: spec.dir === 'sl-en' ? s.sl : s.en,
        speak: spec.dir === 'sl-en' ? s.sl : undefined,
        options,
        answerId: 'right',
        answerText: right,
        layout: 'list',
        words: s.words,
        meaning: spec.dir === 'en-sl' ? s.en : undefined,
      };
    }
    case 'tiles': {
      const s = SENTENCE_BY_ID[spec.sentence];
      if (!s) return null;
      const target = spec.dir === 'en-sl' ? 'sl' : 'en';
      const answerTokens = tokenize(target === 'sl' ? s.sl : s.en);
      const extra = sentenceDistractorTokens(s, target, Math.min(4, Math.max(2, 6 - answerTokens.length)), rng);
      const tiles = shuffle([...answerTokens, ...extra], rng).map((text, i) => ({ id: `t${i}`, text }));
      return {
        key: nextKey('tiles'),
        kind: 'tiles',
        title: 'Translate this sentence',
        prompt: spec.dir === 'sl-en' ? s.sl : s.en,
        promptLang: spec.dir === 'sl-en' ? 'sl' : 'en',
        speak: spec.dir === 'sl-en' ? s.sl : undefined,
        tiles,
        accepted: acceptedS(s, target),
        words: s.words,
      };
    }
    case 'type': {
      if (spec.word) {
        const w = VOCAB_BY_ID[spec.word];
        if (!w) return null;
        const toSl = spec.dir === 'en-sl';
        return {
          key: nextKey('type'),
          kind: 'type',
          title: toSl ? 'Write this in Slovenian' : 'Write this in English',
          prompt: toSl ? cap(w.en) : cap(w.sl),
          promptLang: toSl ? 'en' : 'sl',
          speak: toSl ? undefined : w.sl,
          accepted: toSl ? acceptedSlFor(w) : acceptedEn(w),
          answerLang: toSl ? 'sl' : 'en',
          words: [w.id],
        };
      }
      const s = SENTENCE_BY_ID[spec.sentence ?? ''];
      if (!s) return null;
      const toSl = spec.dir === 'en-sl';
      return {
        key: nextKey('type'),
        kind: 'type',
        title: toSl ? 'Write this in Slovenian' : 'Write this in English',
        prompt: toSl ? s.en : s.sl,
        promptLang: toSl ? 'en' : 'sl',
        speak: toSl ? undefined : s.sl,
        accepted: acceptedS(s, toSl ? 'sl' : 'en'),
        answerLang: toSl ? 'sl' : 'en',
        words: s.words,
      };
    }
    case 'match': {
      const ws = distinctWords(spec.words);
      return {
        key: nextKey('match'),
        kind: 'match',
        title: 'Tap the matching pairs',
        pairs: ws.map((w) => ({ id: w.id, sl: w.sl, en: w.en })),
        words: ws.map((w) => w.id),
      };
    }
    case 'matchAudio': {
      // only words with a voice clip; too few left → a normal match of all the words
      const ws = distinctWords(spec.words);
      const heard = ws.filter((w) => hasClip(w.sl));
      if (heard.length < MIN_AUDIO_PAIRS) return resolveSpec({ type: 'match', words: spec.words }, lessonId, rng);
      return {
        key: nextKey('matchAudio'),
        kind: 'matchAudio',
        title: 'Tap the matching pairs',
        pairs: heard.map((w) => ({ id: w.id, sl: w.sl, en: w.en })),
        words: heard.map((w) => w.id),
      };
    }
    case 'listen': {
      if (spec.word) {
        const w = VOCAB_BY_ID[spec.word];
        if (!w) return null;
        const opts = shuffle([w, ...distractors(w, pool, 3, rng, false)], rng);
        return {
          key: nextKey('listen'),
          meaning: cap(w.en),
          kind: 'listen',
          title: 'Tap what you hear',
          speak: w.sl,
          options: opts.map((o) => ({ id: o.id, label: o.sl })),
          answerId: w.id,
          answerText: w.sl,
          words: [w.id],
        };
      }
      const s = SENTENCE_BY_ID[spec.sentence ?? ''];
      if (!s) return null;
      const others = shuffle(SENTENCES.filter((o) => o.id !== s.id && Math.abs(o.sl.length - s.sl.length) < 14), rng).slice(0, 2);
      const opts = shuffle([s, ...others], rng);
      return {
        key: nextKey('listen'),
        meaning: s.en,
        kind: 'listen',
        title: 'Tap what you hear',
        speak: s.sl,
        options: opts.map((o) => ({ id: o.id, label: o.sl })),
        answerId: s.id,
        answerText: s.sl,
        words: s.words,
      };
    }
    case 'speak': {
      const s = SENTENCE_BY_ID[spec.sentence];
      if (!s) return null;
      return { key: nextKey('speak'), kind: 'speak', title: 'Speak this sentence', text: s.sl, en: s.en, accepted: heardS(s), words: s.words, meaning: s.en };
    }
    case 'hearTiles': {
      const s = SENTENCE_BY_ID[spec.sentence];
      if (!s) return null;
      const answerTokens = tokenize(s.sl);
      const extra = sentenceDistractorTokens(s, 'sl', Math.min(4, Math.max(2, 6 - answerTokens.length)), rng);
      return {
        key: nextKey('hear'),
        meaning: s.en,
        kind: 'tiles',
        title: 'Tap what you hear',
        prompt: '',
        promptLang: 'sl',
        speak: s.sl,
        tiles: shuffle([...answerTokens, ...extra], rng).map((text, i) => ({ id: `t${i}`, text })),
        accepted: heardS(s),
        audioOnly: true,
        words: s.words,
      };
    }
    case 'dictation': {
      const w = spec.word ? VOCAB_BY_ID[spec.word] : undefined;
      const s = spec.sentence ? SENTENCE_BY_ID[spec.sentence] : undefined;
      const item = w ?? s;
      if (!item) return null;
      return {
        key: nextKey('dictation'),
        meaning: s ? s.en : w ? cap(w.en) : undefined,
        kind: 'type',
        title: 'Type what you hear',
        prompt: '',
        promptLang: 'sl',
        speak: item.sl,
        accepted: s ? heardS(s) : [item.sl, ...(item.slAlts ?? [])],
        answerLang: 'sl',
        audioOnly: true,
        words: w ? [w.id] : (s?.words ?? []),
      };
    }
    case 'gap':
    case 'gap2':
      return resolveGap(spec, rng);
    case 'number': {
      const item = spec.price ? priceItem(spec.n) : digitItem(spec.n);
      if (!item) return null;
      return {
        key: nextKey('number'),
        kind: 'number',
        title: 'Write it in Slovenian',
        display: item.display,
        price: item.price,
        accepted: item.accepted,
        en: item.en,
        words: item.words,
        meaning: `${item.display} = ${item.en}`,
      };
    }
    case 'judge': {
      const w = spec.word ? VOCAB_BY_ID[spec.word] : undefined;
      const s = spec.sentence ? SENTENCE_BY_ID[spec.sentence] : undefined;
      const sl = w ? cap(w.sl) : s?.sl;
      const en = w ? cap(w.en) : s?.en;
      if (!sl || !en) return null;
      const lie = w ? distractors(w, pool, 1, rng, false)[0]?.en : falseMeaning(s!, lessonId, rng);
      const truth = !lie || rng() < 0.5;
      return {
        key: nextKey('judge'),
        kind: 'judge',
        title: spec.hear ? 'Listen: does it mean this?' : 'Does it mean this?',
        sl,
        claim: truth ? en : cap(lie),
        answerId: truth ? 'yes' : 'no',
        audioOnly: spec.hear,
        words: w ? [w.id] : (s?.words ?? []),
        meaning: en,
      };
    }
    case 'spell': {
      const w = VOCAB_BY_ID[spec.word];
      if (!w || !spellable(w.id)) return null;
      const right = [...w.sl];
      const letters = shuffle([...right, ...letterDecoys(w.sl, right.length < 5 ? 2 : 1, rng)], rng).map((text, i) => ({ id: `l${i}`, text }));
      return {
        key: nextKey('spell'),
        kind: 'spell',
        title: spec.hear ? 'Spell what you hear' : 'Spell it in Slovenian',
        prompt: cap(w.en),
        pic: w.pic,
        speak: w.sl,
        letters,
        accepted: [w.sl],
        audioOnly: spec.hear,
        words: [w.id],
        meaning: cap(w.en),
      };
    }
    case 'dialogue': {
      const options = shuffle(
        spec.options.map((label, i) => ({ id: i === 0 ? 'right' : `w${i}`, label, speak: label })),
        rng,
      );
      return {
        key: nextKey('dialogue'),
        kind: 'dialogue',
        title: 'Story',
        cast: spec.cast,
        lines: spec.lines,
        prompt: spec.prompt,
        options,
        answerId: 'right',
        answerText: spec.options[0],
        reply: spec.reply,
        words: spec.words,
        meaning: spec.reply,
        ...(spec.mode === 'build' ? replyTiles(spec.options, rng) : { mode: spec.mode }),
      };
    }
  }
}

export interface BuildOpts {
  rng?: Rng;
  audio?: boolean; // false → listening exercises are dropped
  speak?: boolean; // true → speaking exercises are added (speech recognition available and not paused)
  /** Previously learned (weak) word ids to interleave as quick review: Duolingo-style mixing of old and new. */
  review?: string[];
  /** Replaying a finished lesson: skip the "new word" cards, the learner has met these words already. */
  replay?: boolean;
  /**
   * Practice round on a lesson node (see LESSON_ROUNDS and engine/rounds.ts): 0 is the lesson itself, 1 "listen",
   * 2 "build", 3+ "real life". Rounds 1+ never teach, are shorter, and lean more on producing.
   */
  round?: number;
}

const AUDIO_ONLY = new Set<ExerciseSpec['type']>(['listen', 'hearTiles', 'dictation']);

/* ───────────── audio match pairs ───────────── */

/** Pairs in an audio match (Duolingo's radio warm-up uses four), and the fewest that still make one. */
export const AUDIO_PAIRS = 4;
export const MIN_AUDIO_PAIRS = 3;

/** A word can be matched by ear: it has a voice clip and doesn't read the same in English (taksi/taxi would be free). */
export const audioMatchable = (id: string) => {
  const w = VOCAB_BY_ID[id];
  return !!w && w.sl.toLowerCase() !== w.en.toLowerCase() && hasClip(w.sl);
};

/** The words of a match, in order, dropping any that would pair ambiguously with an earlier one (živjo=hi vs zdravo=hello). */
function distinctWords(ids: string[]): Word[] {
  const out: Word[] = [];
  for (const id of ids) {
    const w = VOCAB_BY_ID[id];
    if (w && !out.some((o) => meaningClash(o, w))) out.push(w);
  }
  return out;
}

/** Up to `n` word ids from `ids` (in order) with no two sharing a Slovenian or English text (moj/moja both mean "my"). */
function distinctPairs(ids: string[], n: number, taken: string[] = []): string[] {
  const out = [...taken];
  for (const id of ids) {
    const w = VOCAB_BY_ID[id];
    if (out.length >= n) break;
    if (!w || out.includes(id) || out.some((x) => meaningClash(VOCAB_BY_ID[x], w))) continue;
    out.push(id);
  }
  return out.slice(taken.length);
}

/** Audio off: an audio match becomes a normal match on the same words (nothing is lost, it just shows the text). */
export function toTextMatch(ex: Extract<Exercise, { kind: 'matchAudio' }>): Exercise {
  return { ...ex, key: ex.key + 't', kind: 'match' };
}

/**
 * Audio match pairs, generated once per lesson when audio is available:
 *  - a lesson with two or more "match the pairs" rounds turns its last one (3–4 words, all with clips) into an audio match,
 *    so the lesson doesn't get longer;
 *  - otherwise one is added on the lesson's new words that have clips (topped up with words from earlier lessons),
 *    placed after their intro cards.
 * Authored `matchAudio` specs replace the generated one.
 */
export function addAudioMatch(specs: ExerciseSpec[], lesson: Lesson, rng: Rng): void {
  if (specs.some((s) => s.type === 'matchAudio')) return;
  const matches = specs.map((s, i) => [s, i] as const).filter(([s]) => s.type === 'match');
  if (matches.length >= 2) {
    for (const [s, i] of [...matches].reverse()) {
      const words = (s as { words: string[] }).words;
      const fits = words.length >= MIN_AUDIO_PAIRS && words.length <= AUDIO_PAIRS && distinctPairs(words, AUDIO_PAIRS).length === words.length;
      if (fits && words.every(audioMatchable)) {
        specs[i] = { type: 'matchAudio', words };
        return;
      }
    }
  }
  const own = distinctPairs(shuffle(lesson.newWords.filter(audioMatchable), rng), AUDIO_PAIRS);
  if (own.length < 2) return; // nothing of this lesson's own to hear
  const older = [...knownByLesson(lesson.id)].filter((id) => !lesson.newWords.includes(id) && audioMatchable(id));
  const words = [...own, ...distinctPairs(shuffle(older, rng), AUDIO_PAIRS, own)];
  if (words.length < MIN_AUDIO_PAIRS) return;
  const after = Math.max(-1, ...words.map((id) => specs.findIndex((s) => s.type === 'teach' && s.word === id)));
  specs.splice(Math.min(specs.length, Math.max(after + 2, Math.floor(specs.length * 0.65))), 0, { type: 'matchAudio', words });
}

/** Sentences a lesson practises, in order of first use. */
export function lessonSentences(lesson: Lesson): string[] {
  const out: string[] = [];
  for (const e of lesson.exercises) if ('sentence' in e && e.sentence && !out.includes(e.sentence)) out.push(e.sentence);
  return out;
}

/** Word ids an exercise spec practises (teach cards excluded). */
export function specWords(s: ExerciseSpec): string[] {
  if (s.type === 'teach') return [];
  const out: string[] = [];
  if ('word' in s && s.word) out.push(s.word);
  if ('words' in s && s.words) out.push(...s.words);
  if ('sentence' in s && s.sentence) out.push(...(SENTENCE_BY_ID[s.sentence]?.words ?? []));
  if (s.type === 'number') out.push(...((s.price ? priceItem(s.n) : digitItem(s.n))?.words ?? []));
  return Array.from(new Set(out));
}

/** Practice uses a new word needs in its own lesson, not counting the intro card (Duolingo repeats new items several times). */
export const MIN_PRACTICE = 3;

/**
 * Duolingo-style pacing for new words, applied to every authored lesson:
 *  1. every new word gets its intro card before the first exercise that uses it;
 *  2. right after the card comes an easy recognition exercise for that word;
 *  3. every new word is practised at least MIN_PRACTICE times in the lesson (extra quick exercises are added).
 */
export function paceNewWords(lesson: Lesson, specs: ExerciseSpec[], opts: { replay?: boolean; audio?: boolean } = {}): ExerciseSpec[] {
  const out = [...specs];
  const uses = (id: string) => out.filter((s) => specWords(s).includes(id)).length;
  const recog = (id: string, n: number): ExerciseSpec => {
    const w = VOCAB_BY_ID[id];
    const kinds: ExerciseSpec[] = w?.pic ? [{ type: 'pick', word: id }, { type: 'meaning', word: id }] : [{ type: 'meaning', word: id }];
    if (opts.audio !== false) kinds.push({ type: 'listen', word: id });
    return kinds[n % kinds.length];
  };
  for (const id of lesson.newWords) {
    if (!VOCAB_BY_ID[id]) continue;
    const firstUse = out.findIndex((s) => specWords(s).includes(id));
    let teachAt = out.findIndex((s) => s.type === 'teach' && s.word === id);
    if (!opts.replay) {
      // 1. intro card before first use (move a late one, add a missing one)
      if (teachAt === -1 || (firstUse !== -1 && teachAt > firstUse)) {
        if (teachAt !== -1) out.splice(teachAt, 1);
        teachAt = firstUse === -1 ? out.length : firstUse;
        out.splice(teachAt, 0, { type: 'teach', word: id });
      }
      // 2. recognise it straight away
      const next = out[teachAt + 1];
      if (!next || !specWords(next).includes(id) || next.type === 'tiles' || next.type === 'type') out.splice(teachAt + 1, 0, recog(id, 0));
    }
  }
  // 3. enough repetition: "match the pairs" rounds practise four words at once (spread over the lesson);
  //    a word still short after that gets one quick recognition exercise of its own.
  const matchable = (id: string) => !!VOCAB_BY_ID[id] && VOCAB_BY_ID[id].sl.toLowerCase() !== VOCAB_BY_ID[id].en.toLowerCase();
  const short = () => lesson.newWords.filter((id) => matchable(id) && uses(id) < MIN_PRACTICE);
  for (let round = 0; round < 3 && short().length >= 2; round++) {
    const need = short();
    const fill = lesson.newWords.filter((id) => matchable(id) && !need.includes(id));
    const words: string[] = [];
    for (const id of [...need, ...fill]) {
      const w = VOCAB_BY_ID[id];
      if (words.length < 4 && !words.some((x) => meaningClash(VOCAB_BY_ID[x], w))) words.push(id);
    }
    if (words.length < 2) break;
    // after every word in the round has been introduced
    const ready = Math.max(...words.map((id) => out.findIndex((s) => s.type === 'teach' && s.word === id))) + 2;
    const at = Math.min(out.length, Math.max(ready, Math.floor(out.length * (0.5 + round * 0.25))));
    out.splice(at, 0, { type: 'match', words });
  }
  for (const id of lesson.newWords) {
    let n = 1;
    while (VOCAB_BY_ID[id] && uses(id) < MIN_PRACTICE && n < 3) out.splice(Math.floor(out.length * 0.85), 0, recog(id, n++));
  }
  return out;
}

/**
 * Fill in the blank, generated: one `gap2` and one `gap` per lesson on sentences it has already practised
 * (each only if the lesson has no authored one of that kind and a sentence has the near-forms for it).
 */
export function addGaps(specs: ExerciseSpec[], sentences: string[], rng: Rng): void {
  const used = new Set(specs.filter((s) => s.type === 'gap' || s.type === 'gap2').map((s) => (s as { sentence: string }).sentence));
  const place = (spec: ExerciseSpec, frac: number) => {
    const sid = (spec as { sentence: string }).sentence;
    const firstUse = specs.findIndex((e) => e !== spec && 'sentence' in e && e.sentence === sid);
    const at = Math.max(firstUse + 2, Math.floor(specs.length * frac));
    specs.splice(Math.min(at, specs.length), 0, spec);
    used.add(sid);
  };
  for (const [type, blanks, frac] of [['gap2', 2, 0.75], ['gap', 1, 0.5]] as const) {
    if (specs.some((s) => s.type === type)) continue;
    const sid = shuffle(sentences, rng).find((id) => !used.has(id) && SENTENCE_BY_ID[id] && canGap(SENTENCE_BY_ID[id], blanks));
    if (sid) place({ type, sentence: sid }, frac);
  }
}

/* ───────────── type the number ───────────── */

/** Word ids taught by every lesson up to and including this one, in course order. */
export function knownByLesson(lessonId: string): Set<string> {
  const out = new Set<string>();
  for (const u of UNITS)
    for (const l of u.lessons) {
      l.newWords.forEach((id) => out.add(id));
      if (l.id === lessonId) return out;
    }
  return out;
}

/**
 * Type the number, generated for lessons that teach number words or prices (Duolingo's giant-digit exercise):
 *  - a lesson that teaches number words gets one digit ("7" → sedem) on one of its new numbers;
 *  - once "evro" has been taught, a lesson that teaches numbers or "evro" also gets one price ("5 €" → pet evrov),
 *    on a new number when it can be a price, else on any number known by then.
 * Authored `number` specs of a kind replace the generated one.
 */
export function addNumbers(specs: ExerciseSpec[], lesson: Lesson, rng: Rng): void {
  const nums = lesson.newWords.filter((id) => id in NUMBER_VALUES);
  const known = knownByLesson(lesson.id);
  const has = (price: boolean) => specs.some((s) => s.type === 'number' && !!s.price === price);
  const place = (spec: ExerciseSpec, words: string[], frac: number) => {
    const after = Math.max(-1, ...words.map((id) => specs.findIndex((s) => s.type === 'teach' && s.word === id)));
    specs.splice(Math.min(specs.length, Math.max(after + 2, Math.floor(specs.length * frac))), 0, spec);
  };
  if (nums.length && !has(false)) {
    const id = nums[Math.floor(rng() * nums.length)];
    place({ type: 'number', n: NUMBER_VALUES[id] }, [id], 0.55);
  }
  if ((nums.length || lesson.newWords.includes('evro')) && known.has('evro') && !has(true)) {
    const fresh = nums.filter((id) => isPriceable(NUMBER_VALUES[id]));
    const pool = fresh.length ? fresh : [...known].filter((id) => id in NUMBER_VALUES && isPriceable(NUMBER_VALUES[id]));
    if (pool.length) {
      const id = pool[Math.floor(rng() * pool.length)];
      place({ type: 'number', n: NUMBER_VALUES[id], price: true }, [id, 'evro'], 0.7);
    }
  }
}

export function buildLesson(lesson: Lesson, opts: BuildOpts = {}): Exercise[] {
  const rng = opts.rng ?? Math.random;
  const audio = opts.audio !== false;
  const filtered = lesson.exercises
    .filter((s) => (audio || !AUDIO_ONLY.has(s.type)) && (opts.speak || s.type !== 'speak') && !((opts.replay || (opts.round ?? 0) > 0) && s.type === 'teach'))
    .map((s): ExerciseSpec => (!audio && s.type === 'matchAudio' ? { type: 'match', words: s.words } : s));
  const isStory = lesson.exercises.every((e) => e.type === 'dialogue');
  const round = lesson.review || isStory ? 0 : (opts.round ?? 0);
  if (round > 0) return addReview(buildRound(lesson, round, { rng, audio, speak: opts.speak }), lesson, { ...opts, audio, rng }, 1);
  const specs = lesson.review || isStory ? filtered : paceNewWords(lesson, filtered, { replay: opts.replay, audio });

  // More listening: one "tap what you hear" on a sentence the lesson has already practised.
  if (audio && !isStory && !lesson.review && !specs.some((s) => s.type === 'hearTiles')) {
    const sents = lessonSentences(lesson);
    if (sents.length) {
      const sid = sents[Math.floor(rng() * sents.length)];
      const firstUse = specs.findIndex((e) => 'sentence' in e && e.sentence === sid);
      const at = Math.max(firstUse + 2, Math.floor(specs.length * 0.6));
      specs.splice(Math.min(at, specs.length), 0, { type: 'hearTiles', sentence: sid });
    }
  }

  // Speaking: one "say it out loud" on a short sentence the lesson has practised (Duolingo-style).
  if (opts.speak && !isStory && !lesson.review && !specs.some((s) => s.type === 'speak')) {
    const used = new Set(specs.filter((s) => s.type === 'hearTiles').map((s) => (s as { sentence: string }).sentence));
    const sents = lessonSentences(lesson).filter((id) => (SENTENCE_BY_ID[id]?.sl.split(/\s+/).length ?? 99) <= 6);
    const pool = sents.filter((id) => !used.has(id));
    const pick = (pool.length ? pool : sents)[Math.floor(rng() * (pool.length || sents.length))];
    if (pick) {
      const firstUse = specs.findIndex((e) => 'sentence' in e && e.sentence === pick);
      const at = Math.max(firstUse + 2, Math.floor(specs.length * 0.8));
      specs.splice(Math.min(at, specs.length), 0, { type: 'speak', sentence: pick });
    }
  }

  if (!isStory && !lesson.review) addGaps(specs, lessonSentences(lesson), rng);
  if (!isStory && !lesson.review) addNumbers(specs, lesson, rng);
  if (audio && !isStory && !lesson.review) addAudioMatch(specs, lesson, rng);

  const out = specs.map((s) => resolveSpec(s, lesson.id, rng)).filter((e): e is Exercise => e !== null);

  if (isStory || lesson.review) return out;
  return addReview(out, lesson, { ...opts, audio, rng }, lesson.newWords.length >= 6 ? 1 : 2);
}

/** Interleaved review of older words (not in stories or unit reviews). */
function addReview(out: Exercise[], lesson: Lesson, opts: { rng: Rng; audio: boolean; review?: string[] }, max: number): Exercise[] {
  const { rng, audio } = opts;
  if (opts.review?.length) {
    const own = new Set(lesson.newWords);
    const picks = opts.review.filter((id) => !own.has(id) && VOCAB_BY_ID[id]).slice(0, max);
    picks.forEach((id, i) => {
      const w = VOCAB_BY_ID[id];
      const kinds: ExerciseSpec[] = [{ type: 'meaning', word: id }, { type: 'type', word: id, dir: 'en-sl' }];
      if (w.pic) kinds.push({ type: 'pick', word: id });
      if (audio) kinds.push({ type: 'listen', word: id });
      const ex = resolveSpec(kinds[Math.floor(rng() * kinds.length)], null, rng);
      if (!ex) return;
      out.splice(Math.floor(out.length * (i === 0 ? 0.45 : 0.8)), 0, { ...ex, review: true });
    });
  }
  return out;
}

/** Review session from SRS-due word ids. Mixes exercise types; never teaches. */
export function buildPractice(wordIds: string[], opts: BuildOpts = {}): Exercise[] {
  const rng = opts.rng ?? Math.random;
  const words = wordIds.map((id) => VOCAB_BY_ID[id]).filter(Boolean).slice(0, 8);
  const out: Exercise[] = [];
  words.forEach((w, i) => {
    const kinds: ExerciseSpec[] = [];
    if (w.pic) kinds.push({ type: 'pick', word: w.id });
    kinds.push({ type: 'meaning', word: w.id }, { type: 'type', word: w.id, dir: 'en-sl' });
    if (opts.audio !== false) kinds.push({ type: 'listen', word: w.id });
    const spec = kinds[(i + Math.floor(rng() * kinds.length)) % kinds.length];
    const ex = resolveSpec(spec, null, rng);
    if (ex) out.push(ex);
  });
  // Match the pairs: by ear when audio is on and four due words have clips, else by reading.
  const matchable = words.filter((w) => w.sl.toLowerCase() !== w.en.toLowerCase());
  const heard = opts.audio !== false ? distinctPairs(shuffle(matchable.map((w) => w.id).filter(audioMatchable), rng), AUDIO_PAIRS) : [];
  const pairs = heard.length >= AUDIO_PAIRS ? heard : distinctPairs(shuffle(matchable.map((w) => w.id), rng), AUDIO_PAIRS);
  if (pairs.length >= 4) {
    const m = resolveSpec({ type: heard.length >= AUDIO_PAIRS ? 'matchAudio' : 'match', words: pairs }, null, rng);
    if (m) out.splice(Math.min(3, out.length), 0, m);
  }
  // A sentence that uses one of the words, if there is one
  const sent = SENTENCES.find((s) => s.words.some((id) => wordIds.includes(id)));
  if (sent) {
    const t = resolveSpec({ type: 'tiles', sentence: sent.id, dir: rng() < 0.5 ? 'sl-en' : 'en-sl' }, null, rng);
    if (t) out.push(t);
  }
  // Fill in the blank on another sentence with a due word: endings are what fades first.
  // (sentences made only of the learner's words first)
  const known = (s: Sentence) => s.words.every((id) => wordIds.includes(id));
  const gapSents = shuffle(
    SENTENCES.filter((s) => s.id !== sent?.id && s.words.some((id) => wordIds.includes(id))),
    rng,
  ).sort((a, b) => Number(known(b)) - Number(known(a)));
  const two = rng() < 0.4;
  const gs = gapSents.find((s) => canGap(s, two ? 2 : 1)) ?? gapSents.find((s) => canGap(s, 1));
  if (gs) {
    const g = resolveSpec({ type: two && canGap(gs, 2) ? 'gap2' : 'gap', sentence: gs.id }, null, rng);
    if (g) out.splice(Math.floor(out.length / 2), 0, g);
  }
  // Type the number when a number word is due: a price if "evro" is due too and the number can be one.
  const nums = wordIds.filter((id) => id in NUMBER_VALUES);
  if (nums.length) {
    const id = nums[Math.floor(rng() * nums.length)];
    const n = NUMBER_VALUES[id];
    const ex = resolveSpec({ type: 'number', n, price: wordIds.includes('evro') && isPriceable(n) && rng() < 0.6 }, null, rng);
    if (ex) out.splice(Math.floor(out.length / 3), 0, ex);
  }
  return out;
}

export function allUnitWordIds(): string[] {
  return UNITS.flatMap((u) => u.lessons.flatMap((l) => l.newWords));
}

/* ───────────── Legendary replay ───────────── */

/** A Legendary run is this many exercises (Duolingo's is about 13). */
export const LEGENDARY_LEN = 13;
export const LEGENDARY_MIN = 12;
export const LEGENDARY_MAX = 14;

/** Normal lessons can be replayed as Legendary (not unit reviews, not dialogue-only lessons). */
export const canLegendary = (l: Lesson) => !l.review && !l.exercises.every((e) => e.type === 'dialogue') && (lessonSentences(l).some((id) => SENTENCE_BY_ID[id]) || l.newWords.length >= 4);

/**
 * Legendary: the same lesson words and sentences in a harder mix. No intro cards, no speaking (a recogniser misfire
 * would end the run), mostly production: build en→sl from tiles, type in Slovenian, fill the blanks, type the number,
 * match by ear when audio is on. Picked round-robin from these buckets so kinds alternate.
 */
export function buildLegendary(lesson: Lesson, opts: BuildOpts = {}): Exercise[] {
  const rng = opts.rng ?? Math.random;
  const audio = opts.audio !== false;
  const sents = shuffle(lessonSentences(lesson).filter((id) => SENTENCE_BY_ID[id]), rng);
  const short = (id: string) => SENTENCE_BY_ID[id].sl.split(/\s+/).length <= 5;
  const words = shuffle(lesson.newWords.filter((id) => VOCAB_BY_ID[id] && VOCAB_BY_ID[id].sl.toLowerCase() !== VOCAB_BY_ID[id].en.toLowerCase()), rng);

  // the generated kinds: fill in the blank(s), type the number, match the pairs (by ear when audio is on)
  const gen: ExerciseSpec[] = [];
  addGaps(gen, sents, rng);
  addNumbers(gen, lesson, rng);
  if (audio) addAudioMatch(gen, lesson, rng);
  if (!gen.some((s) => s.type === 'matchAudio')) {
    const pairs = distinctPairs(words, AUDIO_PAIRS);
    if (pairs.length >= MIN_AUDIO_PAIRS) gen.push({ type: 'match', words: pairs });
  }
  // the core, taken round-robin (weight = items per round): build the Slovenian sentence from tiles,
  // type it in Slovenian (short sentences: fewer ways to word them; then the lesson's words), listen, one chat
  const dict = sents.filter(short).map((id): ExerciseSpec => ({ type: 'dictation', sentence: id }));
  const core: [ExerciseSpec[], number][] = [
    [sents.map((id): ExerciseSpec => ({ type: 'tiles', sentence: id, dir: 'en-sl' })), 2],
    [[...sents.filter(short).slice(0, 2).map((id): ExerciseSpec => ({ type: 'type', sentence: id, dir: 'en-sl' })), ...words.map((id): ExerciseSpec => ({ type: 'type', word: id, dir: 'en-sl' }))], 2],
    [audio && sents.length ? [{ type: 'hearTiles', sentence: sents[sents.length - 1] }, ...dict.slice(0, 1)] : [], 1],
    [lesson.exercises.filter((e) => e.type === 'dialogue').slice(0, 1), 1],
    // fillers for small lessons: the other direction, then recognising words by ear or by meaning
    [sents.map((id): ExerciseSpec => ({ type: 'tiles', sentence: id, dir: 'sl-en' })), 0],
    [words.map((id): ExerciseSpec => (audio ? { type: 'listen', word: id } : { type: 'meaning', word: id })), 0],
  ];

  const seen = new Set<string>();
  const take = (spec: ExerciseSpec): Exercise | null => {
    const id = JSON.stringify(spec);
    if (seen.has(id)) return null;
    seen.add(id);
    return resolveSpec(spec, lesson.id, rng);
  };
  const special = shuffle(gen, rng).slice(0, 4).map(take).filter((e): e is Exercise => e !== null);
  const need = LEGENDARY_LEN - special.length;
  const main: Exercise[] = [];
  const at = core.map(() => 0);
  const pull = (i: number) => {
    while (at[i] < core[i][0].length) {
      const ex = take(core[i][0][at[i]++]);
      if (ex) return main.push(ex);
    }
  };
  // weighted rounds while the core lasts, then the fillers one by one
  while (main.length < need && core.some(([b, w], i) => w > 0 && at[i] < b.length))
    core.forEach(([, w], i) => {
      for (let k = 0; k < w && main.length < need; k++) pull(i);
    });
  for (let i = 0; main.length < need && i < core.length; i = at[i] < core[i][0].length ? i : i + 1) {
    const before = main.length;
    pull(i);
    if (main.length === before) at[i] = core[i][0].length;
  }
  // spread the special kinds evenly through the run
  const out = [...main];
  special.forEach((ex, k) => out.splice(Math.min(out.length, Math.round(((k + 1) * (out.length + k + 1)) / (special.length + 1)) - 1), 0, ex));
  return out;
}

/* ───────────── unit skip test ───────────── */

/** A skip test is this many exercises (Duolingo's jump test is about 13), with its own hearts. */
export const SKIP_LEN = 12;
export const SKIP_HEARTS = 5;
/** Exercises taken from the unit you jump to (a peek at where you'll start); the rest test what you skip. */
export const SKIP_AHEAD = 2;

/** Zlatko's pep cards at 25 %, 50 % and 75 % of the test (one line picked per card). */
export const SKIP_PEP: string[][] = [
  ["You're off to a flying start! My horns are tingling.", 'Look at you go! Was that a {Bravo|Well done} I heard?', 'Great start! Keep that pace.'],
  ["Halfway there! I'm already packing my scarf.", 'Halfway! {Odlično|Excellent}, keep going.', "You're halfway there. I believe in you!"],
  ['Nearly there! I can smell the burek from here.', 'Just a few more! You clearly know your stuff.', 'Impressive stuff! The finish line is right there.'],
];

const playable = (l: Lesson) => !l.review && !l.exercises.every((e) => e.type === 'dialogue');

/**
 * The "Jump here?" test: SKIP_LEN exercises spread over the lessons being skipped (what you claim to know), plus
 * SKIP_AHEAD recognition exercises from the first lessons of the unit you jump to. A mixed bag like a normal lesson:
 * tiles both ways, typing, meanings, listening, a chat, plus the generated gap / gap2 / number / audio match.
 * No intro cards, tips or speaking. Three Zlatko pep cards (`say`) sit at 25 / 50 / 75 %.
 */
export function buildSkipTest(target: Unit, skipped: Lesson[], opts: BuildOpts = {}): Exercise[] {
  const rng = opts.rng ?? Math.random;
  const audio = opts.audio !== false;
  const past = skipped.filter(playable);
  const ahead = target.lessons.filter(playable).slice(0, 2);
  const pool = past.length ? past : ahead;
  const aheadN = past.length ? SKIP_AHEAD : 0;

  const seen = new Set<string>();
  const take = (spec: ExerciseSpec, lessonId: string | null): Exercise | null => {
    const id = JSON.stringify(spec);
    if (seen.has(id)) return null;
    seen.add(id);
    return resolveSpec(spec, lessonId, rng);
  };
  const realWord = (id: string) => VOCAB_BY_ID[id] && VOCAB_BY_ID[id].sl.toLowerCase() !== VOCAB_BY_ID[id].en.toLowerCase();
  const lessonOfSentence = (sid: string) => pool.find((l) => lessonSentences(l).includes(sid))?.id ?? null;

  // the generated kinds across the whole pool: fill in the blank(s), type the number, match the pairs (by ear with audio)
  const sents = shuffle(Array.from(new Set(pool.flatMap(lessonSentences))).filter((id) => SENTENCE_BY_ID[id]), rng);
  const special: Exercise[] = [];
  const gaps: ExerciseSpec[] = [];
  addGaps(gaps, sents, rng);
  for (const g of shuffle(gaps, rng).slice(0, 1)) {
    const ex = take(g, lessonOfSentence((g as { sentence: string }).sentence));
    if (ex) special.push(ex);
  }
  const numLesson = shuffle(pool.filter((l) => l.newWords.some((id) => id in NUMBER_VALUES)), rng)[0];
  if (numLesson) {
    const nums: ExerciseSpec[] = [];
    addNumbers(nums, numLesson, rng);
    const ex = nums.length ? take(nums[Math.floor(rng() * nums.length)], numLesson.id) : null;
    if (ex) special.push(ex);
  }
  const words = shuffle(Array.from(new Set(pool.flatMap((l) => l.newWords))).filter(realWord), rng);
  const heard = audio ? distinctPairs(words.filter(audioMatchable), AUDIO_PAIRS) : [];
  const pairs = heard.length >= MIN_AUDIO_PAIRS ? heard : distinctPairs(words, AUDIO_PAIRS);
  if (pairs.length >= MIN_AUDIO_PAIRS) {
    const ex = take({ type: heard.length >= MIN_AUDIO_PAIRS ? 'matchAudio' : 'match', words: pairs }, null);
    if (ex) special.push(ex);
  }

  // the core: one exercise per lesson in turn (spread over everything skipped), the kind rotating each time
  const kinds = ['tilesEn', 'meaning', 'typeWord', 'tilesSl', 'listen', 'dialogue', 'typeSentence'] as const;
  const specFor = (kind: (typeof kinds)[number], l: Lesson): ExerciseSpec[] => {
    const ls = shuffle(lessonSentences(l).filter((id) => SENTENCE_BY_ID[id]), rng);
    const lw = shuffle(l.newWords.filter(realWord), rng);
    switch (kind) {
      case 'tilesEn':
        return ls.map((id) => ({ type: 'tiles', sentence: id, dir: 'en-sl' }));
      case 'tilesSl':
        return ls.map((id) => ({ type: 'tiles', sentence: id, dir: 'sl-en' }));
      case 'typeWord':
        return lw.map((id) => ({ type: 'type', word: id, dir: 'en-sl' }));
      case 'typeSentence':
        return ls.filter((id) => SENTENCE_BY_ID[id].sl.split(/\s+/).length <= 5).map((id) => ({ type: 'type', sentence: id, dir: 'en-sl' }));
      case 'meaning':
        return lw.map((id) => (VOCAB_BY_ID[id].pic ? { type: 'pick', word: id } : { type: 'meaning', word: id }));
      case 'listen':
        return audio ? lw.map((id) => ({ type: 'listen', word: id })) : [];
      case 'dialogue':
        return l.exercises.filter((e) => e.type === 'dialogue');
    }
  };
  const need = SKIP_LEN - special.length - aheadN;
  const order = pool.length > need ? Array.from({ length: need }, (_, i) => pool[Math.floor(((i + 0.5) * pool.length) / need)]) : pool;
  const main: Exercise[] = [];
  let k = Math.floor(rng() * kinds.length);
  // rounds over the skipped lessons until they run dry; a short skip (one lesson left) tops up from the unit ahead
  const fillFrom = (lessons: Lesson[]) => {
    for (let before = -1; main.length < need && main.length !== before; ) {
      before = main.length;
      fillRound(lessons);
    }
  };
  const fillRound = (lessons: Lesson[]) => {
    for (const l of lessons) {
      if (main.length >= need) break;
      // the next kind this lesson can make (some lessons have no sentences, no pictures, no chat)
      for (let tries = 0; tries < kinds.length; tries++) {
        const kind = kinds[k++ % kinds.length];
        const ex = specFor(kind, l).map((spec) => take(spec, l.id)).find((e): e is Exercise => e !== null);
        if (ex) {
          main.push(ex);
          break;
        }
      }
    }
  };
  fillFrom(order);
  if (pool !== ahead) fillFrom(ahead);

  // a peek at the unit you jump to: recognising its first words (picture cards where there are pictures)
  const peek: Exercise[] = [];
  for (const id of shuffle(ahead.flatMap((l) => l.newWords).filter(realWord), rng)) {
    if (peek.length >= aheadN) break;
    const l = ahead.find((x) => x.newWords.includes(id))!;
    const ex = take(VOCAB_BY_ID[id].pic ? { type: 'pick', word: id } : { type: 'meaning', word: id }, l.id);
    if (ex) peek.push(ex);
  }

  // specials spread evenly through the test, the peek in the second half
  const out = [...main];
  special.forEach((ex, i) => out.splice(Math.min(out.length, Math.round(((i + 1) * (out.length + i + 1)) / (special.length + 1)) - 1), 0, ex));
  peek.forEach((ex, i) => out.splice(Math.min(out.length, Math.round(out.length * (0.55 + i * 0.3))), 0, ex));

  // pep cards after 25 %, 50 % and 75 % of the exercises
  const n = out.length;
  [0.75, 0.5, 0.25].forEach((frac, i) => {
    const at = Math.round(n * frac);
    if (at <= 0 || at >= n) return;
    const lines = SKIP_PEP[2 - i];
    out.splice(at, 0, { key: nextKey('pep'), kind: 'say', text: lines[Math.floor(rng() * lines.length)], mood: 'cheer', words: [] });
  });
  return out;
}

/* ───────────── mixed review sets (Daily refresh, Weak spot) ───────────── */

/** A small seeded rng (mulberry32 on a string hash): the same seed always gives the same sequence. */
export function seededRng(seed: string): Rng {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The lesson that first teaches a word (its unit's words make the best distractors). */
let WORD_LESSON: Record<string, string> | null = null;
function lessonOfWord(id: string): string | null {
  if (!WORD_LESSON) {
    WORD_LESSON = {};
    for (const u of UNITS) for (const l of u.lessons) for (const w of l.newWords) WORD_LESSON[w] ??= l.id;
  }
  return WORD_LESSON[id] ?? null;
}

interface MixInput {
  /** word ids, most wanted first */
  words: string[];
  /** lessons the set draws sentences and chats from, most wanted first */
  lessons: Lesson[];
  n: number;
  rng: Rng;
  audio: boolean;
}

type MixKind = 'tilesEn' | 'meaning' | 'typeWord' | 'tilesSl' | 'listen' | 'typeSentence' | 'dialogue';
const MIX_KINDS: MixKind[] = ['tilesEn', 'meaning', 'typeWord', 'tilesSl', 'listen', 'typeSentence', 'dialogue'];

/**
 * A mixed practice set of `n` exercises from known words and lessons: one match (by ear when audio is on), one gap
 * and one gap2, one type-the-number when a number word is in, then a rotating core (tiles both ways, meaning or
 * picture cards, typing a word or a short sentence, listening, one chat). No intro cards, no speaking.
 */
function mixedSet({ words, lessons, n, rng, audio }: MixInput): Exercise[] {
  const known = new Set(words);
  const realWord = (id: string) => !!VOCAB_BY_ID[id] && VOCAB_BY_ID[id].sl.toLowerCase() !== VOCAB_BY_ID[id].en.toLowerCase();
  const ws = words.filter(realWord);
  // sentences of these lessons whose words are all known (a sentence with unknown words isn't review)
  const sentLesson: Record<string, string> = {};
  for (const l of lessons)
    for (const id of lessonSentences(l)) if (SENTENCE_BY_ID[id] && SENTENCE_BY_ID[id].words.every((w) => known.has(w))) sentLesson[id] ??= l.id;
  const sents = Object.keys(sentLesson);
  const short = (id: string) => SENTENCE_BY_ID[id].sl.split(/\s+/).length <= 5;

  const seen = new Set<string>();
  const take = (spec: ExerciseSpec, lessonId: string | null): Exercise | null => {
    const id = JSON.stringify(spec);
    if (seen.has(id)) return null;
    seen.add(id);
    return resolveSpec(spec, lessonId, rng);
  };

  // the special kinds
  const special: Exercise[] = [];
  const heard = audio ? distinctPairs(ws.filter(audioMatchable), AUDIO_PAIRS) : [];
  const pairs = heard.length >= MIN_AUDIO_PAIRS ? heard : distinctPairs(ws, AUDIO_PAIRS);
  if (pairs.length >= MIN_AUDIO_PAIRS) {
    const ex = take({ type: heard.length >= MIN_AUDIO_PAIRS ? 'matchAudio' : 'match', words: pairs }, null);
    if (ex) special.push(ex);
  }
  const gaps: ExerciseSpec[] = [];
  addGaps(gaps, sents, rng);
  for (const g of gaps) {
    const ex = take(g, sentLesson[(g as { sentence: string }).sentence]);
    if (ex) special.push(ex);
  }
  const nums = ws.filter((id) => id in NUMBER_VALUES);
  if (nums.length) {
    const id = nums[Math.floor(rng() * Math.min(nums.length, 3))];
    const num = NUMBER_VALUES[id];
    const ex = take({ type: 'number', n: num, price: known.has('evro') && isPriceable(num) && rng() < 0.5 }, lessonOfWord(id));
    if (ex) special.push(ex);
  }

  // the core: kinds rotate, words and sentences are used in the order given
  const chats = lessons
    .flatMap((l) => l.exercises.filter((e) => e.type === 'dialogue' && e.words.every((w) => known.has(w))).map((e) => [e, l.id] as [ExerciseSpec, string]))
    .slice(0, 1);
  const candidates = (kind: MixKind): [ExerciseSpec, string | null][] => {
    switch (kind) {
      case 'tilesEn':
        return sents.map((id) => [{ type: 'tiles', sentence: id, dir: 'en-sl' }, sentLesson[id]]);
      case 'tilesSl':
        return [...sents].reverse().map((id) => [{ type: 'tiles', sentence: id, dir: 'sl-en' }, sentLesson[id]]);
      case 'typeSentence':
        return sents.filter(short).map((id) => [{ type: 'type', sentence: id, dir: 'en-sl' }, sentLesson[id]]);
      case 'meaning':
        return ws.map((id) => [VOCAB_BY_ID[id].pic ? { type: 'pick', word: id } : { type: 'meaning', word: id }, lessonOfWord(id)]);
      case 'typeWord':
        return ws.map((id) => [{ type: 'type', word: id, dir: 'en-sl' }, lessonOfWord(id)]);
      case 'listen':
        return audio ? [...ws].reverse().map((id) => [{ type: 'listen', word: id }, lessonOfWord(id)]) : [];
      case 'dialogue':
        return chats;
    }
  };
  const lists = Object.fromEntries(MIX_KINDS.map((k) => [k, candidates(k)])) as Record<MixKind, [ExerciseSpec, string | null][]>;
  // a word is asked about once before any word comes back
  const usedWords = new Set<string>();
  const main: Exercise[] = [];
  const need = Math.max(0, n - special.length);
  let k = Math.floor(rng() * MIX_KINDS.length);
  for (let stall = 0; main.length < need && stall < MIX_KINDS.length; ) {
    const list = lists[MIX_KINDS[k++ % MIX_KINDS.length]];
    let ex: Exercise | null = null;
    for (let pass = 0; pass < 2 && !ex; pass++)
      for (let i = 0; i < list.length && !ex; i++) {
        const [spec, lid] = list[i];
        const w = 'word' in spec && spec.word ? spec.word : null;
        if (pass === 0 && w && usedWords.has(w)) continue;
        ex = take(spec, lid);
        if (ex && w) usedWords.add(w);
      }
    if (ex) {
      main.push(ex);
      stall = 0;
    } else stall++;
  }

  const out = [...main];
  special.forEach((ex, i) => out.splice(Math.min(out.length, Math.round(((i + 1) * (out.length + i + 1)) / (special.length + 1)) - 1), 0, ex));
  return out.slice(0, n);
}

/** Daily refresh: this many exercises, once enough words are learned. */
export const REFRESH_LEN = 12;
export const REFRESH_MIN_WORDS = 10;

/**
 * Daily refresh: one set per local day (the day key is the seed), REFRESH_LEN exercises from the learned words and
 * the lessons already done. Same day + same progress = the same set; another day gives another set.
 */
export function buildRefresh(day: string, learned: string[], doneLessonIds: string[], opts: BuildOpts = {}): Exercise[] {
  const rng = seededRng(`refresh:${day}`);
  const words = shuffle([...learned].filter((id) => VOCAB_BY_ID[id]).sort(), rng);
  const done = new Set(doneLessonIds);
  const lessons = shuffle(
    UNITS.flatMap((u) => u.lessons).filter((l) => done.has(l.id) && !l.review),
    rng,
  );
  return mixedSet({ words, lessons, n: REFRESH_LEN, rng, audio: opts.audio !== false });
}

/** Weak spot: this many exercises from the weakest concept's lessons. */
export const WEAK_LEN = 10;

export interface GrammarConcept {
  tipId: string;
  lessonIds: string[];
  words: string[];
}

/** Grammar concepts: each grammar tip, with its lesson and the lessons after it up to the next tip (same unit), and their words. */
export function grammarConcepts(): GrammarConcept[] {
  const out: GrammarConcept[] = [];
  for (const u of UNITS) {
    let cur: GrammarConcept | null = null;
    for (const l of u.lessons) {
      if (l.review) continue;
      if (l.tip) {
        const tip = TIP_BY_ID[l.tip];
        cur = tip && tip.kind !== 'info' ? { tipId: l.tip, lessonIds: [], words: [] } : null;
        if (cur) out.push(cur);
      }
      if (cur) {
        cur.lessonIds.push(l.id);
        for (const w of l.newWords) if (!cur.words.includes(w)) cur.words.push(w);
      }
    }
  }
  return out;
}

/** The learner's weak spot: the grammar concept (its tip lesson done) whose learned words are weakest in SRS. */
export function findWeakSpot(srs: Record<string, SrsCard>, lessons: Record<string, unknown>, now = new Date()) {
  const concepts = grammarConcepts().filter((c) => lessons[c.lessonIds[0]]);
  const weak = weakestConcept(srs, concepts, now);
  if (!weak) return null;
  const c = concepts.find((x) => x.tipId === weak.tipId)!;
  return { ...weak, lessonIds: c.lessonIds.filter((id) => lessons[id]) };
}

/**
 * The weak-spot intro example: a tip example with its key word marked (a **bold** term of the tip that the example
 * uses, the shortest one that isn't the whole sentence). Falls back to a word the concept teaches.
 */
export function tipExample(tipId: string, conceptWords: string[] = []): { sl: string; en: string; key: [number, number] | null } | null {
  const tip = TIP_BY_ID[tipId];
  if (!tip || !tip.examples.length) return null;
  const text = [...tip.body, ...(tip.table?.rows.flat() ?? []), tip.callout ?? ''].join(' ');
  const bold = Array.from(new Set(Array.from(text.matchAll(/\*\*(.+?)\*\*/g), (m) => m[1].replace(/[.!?,]+$/, '').trim()))).filter(Boolean);
  const find = (sentence: string, term: string): [number, number] | null => {
    const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp(`(?<![\\p{L}])${esc}(?![\\p{L}])`, 'iu').exec(sentence);
    return m ? [m.index, m.index + m[0].length] : null;
  };
  const bare = (s: string) => s.replace(/[.!?,]/g, '').trim().toLowerCase();
  const tokensOf = (s: string) => Array.from(s.matchAll(/\p{L}+/gu), (m) => ({ w: m[0], at: m.index! }));
  // 1. hand-picked (where the guess below would mark the wrong word)
  const pick = WEAK_KEYS[tipId];
  const picked = pick && tip.examples.find((e) => e.sl === pick[0]);
  const pickedIdx = picked ? picked.sl.toLowerCase().indexOf(pick[1].toLowerCase()) : -1;
  const pickedAt: [number, number] | null = picked && pickedIdx >= 0 ? [pickedIdx, pickedIdx + pick[1].length] : null;
  if (picked && pickedAt) return { sl: picked.sl, en: picked.en, key: pickedAt };
  // 2. a bold word or phrase of the tip that the example uses
  const ending = (t: string) => t.startsWith('-') || t.length <= 1;
  for (const ex of tip.examples) {
    const hits = bold
      .filter((t) => !ending(t))
      .map((t) => ({ t, at: find(ex.sl, t) }))
      .filter((h): h is { t: string; at: [number, number] } => !!h.at && bare(h.t) !== bare(ex.sl))
      .sort((a, b) => a.t.length - b.t.length);
    if (hits.length) return { sl: ex.sl, en: ex.en, key: hits[0].at };
  }
  // 3. an ending tip ("-a is feminine"): the word that ends in it
  const ends = bold.map((t) => t.replace(/^-/, '')).filter((t) => t.length <= 3);
  for (const ex of tip.examples)
    for (const t of ends) {
      const tok = tokensOf(ex.sl).find((x) => x.w.length > t.length + 1 && x.w.toLowerCase().endsWith(t.toLowerCase()));
      if (tok) return { sl: ex.sl, en: ex.en, key: [tok.at, tok.at + tok.w.length] };
    }
  // 4. a letter tip ("č sounds like ch") on one-word examples: the letter itself
  for (const ex of tip.examples)
    for (const t of ends) {
      const i = tokensOf(ex.sl).length === 1 ? ex.sl.toLowerCase().indexOf(t.toLowerCase()) : -1;
      if (i >= 0) return { sl: ex.sl, en: ex.en, key: [i, i + t.length] };
    }
  for (const ex of tip.examples)
    for (const id of conceptWords) {
      const w = VOCAB_BY_ID[id];
      const at = w && bare(w.sl) !== bare(ex.sl) ? find(ex.sl, w.sl) : null;
      if (at) return { sl: ex.sl, en: ex.en, key: at };
    }
  // examples that contrast ("Dobro jutro / Dober dan / Dober večer"): the word that only this example has
  const ex0 = tip.examples[0];
  const others = new Set(tip.examples.slice(1).flatMap((e) => tokensOf(e.sl).map((t) => t.w.toLowerCase())));
  const toks = tokensOf(ex0.sl).map((t) => ({ ...t, w: t.w.toLowerCase() }));
  const own = toks.length > 1 && others.size ? toks.filter((t) => !others.has(t.w)) : [];
  if (own.length) {
    const t = own[own.length - 1];
    return { sl: ex0.sl, en: ex0.en, key: [t.at, t.at + t.w.length] };
  }
  return { sl: ex0.sl, en: ex0.en, key: null };
}

/** Hand-picked weak-spot intro examples: tip id → [example sentence, key word]. Only where the guess marks the wrong word. */
export const WEAK_KEYS: Record<string, [string, string]> = {
  sounds: ['čaj', 'č'],
  gender: ['Kava je dobra.', 'Kava'],
  ordering: ['Eno kavo, prosim.', 'kavo'],
  dual: ['Stane dva evra.', 'evra'],
  'he-she': ['Nika je moja prijateljica.', 'prijateljica'],
  possessive: ['Kje je tvoja soba?', 'tvoja'],
  adjectives: ['Jakna je črna.', 'črna'],
  'family-acc': ['Imam brata in sestro.', 'brata'],
};

/** Weak spot session: WEAK_LEN exercises from the concept's lessons, its weakest words first. */
export function buildWeakSpot(lessonIds: string[], weakWords: string[], opts: BuildOpts = {}): Exercise[] {
  const rng = opts.rng ?? Math.random;
  const lessons = lessonIds.map((id) => LESSON_BY_ID[id]).filter(Boolean);
  const own = new Set(lessons.flatMap((l) => l.newWords));
  // weakest first, the first few shuffled so two sessions in a row don't open the same way
  const ordered = weakWords.filter((id) => own.has(id));
  const words = [...shuffle(ordered.slice(0, 4), rng), ...ordered.slice(4)];
  return mixedSet({ words, lessons: shuffle(lessons, rng), n: WEAK_LEN, rng, audio: opts.audio !== false });
}
