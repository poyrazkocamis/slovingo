/**
 * Pure rules for the radio episodes (PodcastPlayer): warm-up order, question checking, playback limits,
 * scoring, and a content check used by the tests. No React, no audio.
 */
import { GIST_QUESTION, isQuestion, warmupWords, type Podcast, type PodcastBeat } from '../content/podcasts';
import { editDistance, stripDiacritics } from '../lib/answer';

type Beat<K extends PodcastBeat['t']> = Extract<PodcastBeat, { t: K }>;

/** Lower case, no accents, no punctuation: how chips are compared with the words of a line. */
export const bare = (w: string) => stripDiacritics(w.toLowerCase()).replace(/[.,!?;:"“”„]/g, '').trim();

/** The words of a Slovenian line, punctuation dropped. */
export const lineWords = (sl: string) => sl.replace(/[.,!?;:"“”„]/g, ' ').split(/\s+/).filter(Boolean);

/** Small seeded RNG (mulberry32) so a warm-up or chip order can be repeated in tests. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(xs: readonly T[], rand: () => number = Math.random): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The order the second voice reads the warm-up words in: every word exactly twice, mixed, never the same
 * word twice in a row, and not just the list read through twice.
 */
export function warmupOrder(n: number, seed: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [0, 0];
  const rand = rng(seed);
  const plain = [...Array(n).keys(), ...Array(n).keys()];
  for (let tries = 0; tries < 200; tries++) {
    const o = shuffle(plain, rand);
    const repeats = o.some((v, i) => i > 0 && o[i - 1] === v);
    const listTwice = o.every((v, i) => v === o[i % n]);
    if (!repeats && !listTwice) return o;
  }
  // fallback that always satisfies the rules: 0 1 0 2 1 3 2 ... (interleaved)
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(i, (i + 1) % n);
  return out;
}

/** Chips for "select 3 words you hear": the picks and the twins, shuffled. */
export const hear3Chips = (b: Beat<'hear3'>, rand: () => number = Math.random) => shuffle([...b.picks, ...b.twins], rand);
/** Is this chip one of the words in the line? */
export const checkPick = (b: Beat<'hear3'>, chip: string) => b.picks.some((p) => bare(p) === bare(chip));
export const checkTf = (b: Beat<'tf'>, said: boolean) => said === b.answer;
/** Multiple choice and gist: the first option is the right one. */
export const checkChoice = (b: Beat<'q' | 'gist'>, picked: string) => picked === b.options[0];

/** Who says the line a hear3 beat replays (its earlier `sl` beat), so it plays in the right voice. */
export function hear3Speaker(p: Podcast, b: Beat<'hear3'>) {
  const src = p.beats.find((x): x is Beat<'sl'> => x.t === 'sl' && x.sl === b.line);
  return src?.who ?? null;
}

/** Forward is only allowed up to the live point: the furthest line already heard. */
export const canForward = (idx: number, furthest: number) => idx < furthest;
/** Back one line (never before the start). */
export const backIndex = (idx: number) => Math.max(0, idx - 1);

/** Interaction points: the warm-up match plus every question beat. */
export const interactions = (p: Podcast) => 1 + p.beats.filter(isQuestion).length;

/** Accuracy over interactions: each mistake counts as one more try. */
export const radioAccuracy = (points: number, mistakes: number) => (points <= 0 ? 1 : points / (points + Math.max(0, mistakes)));

/** Content problems in an episode (empty = fine). */
export function radioProblems(p: Podcast, known: (id: string) => boolean = () => true): string[] {
  const out: string[] = [];
  const bad = (m: string) => out.push(`${p.id}: ${m}`);
  const warm = warmupWords(p);
  if (warm.length !== p.warmup.length) bad('a warm-up word is not in the vocabulary');
  if (warm.length < 3 || warm.length > 4) bad(`has ${warm.length} warm-up words (want 3–4)`);
  if (new Set(warm.map((w) => w.en.toLowerCase())).size !== warm.length) bad('two warm-up words share an English meaning');
  if (new Set(warm.map((w) => w.sl.toLowerCase())).size !== warm.length) bad('repeated warm-up word');
  for (const w of warm) if (bare(w.sl) === bare(w.en)) bad(`warm-up word ${w.sl} is the same in English`);
  for (const w of p.words) if (!known(w)) bad(`unknown word ${w}`);

  const qs = p.beats.filter(isQuestion);
  if (qs.length < 4 || qs.length > 6) bad(`has ${qs.length} question beats (want 4–6)`);
  if (!qs.some((b) => b.t === 'hear3')) bad('no "select 3 words you hear"');
  if (!qs.some((b) => b.t === 'tf')) bad('no true/false');
  if (qs.filter((b) => b.t === 'gist').length !== 1 || qs.at(-1)?.t !== 'gist') bad('must end with exactly one gist question');
  if (isQuestion(p.beats[0])) bad('starts with a question');
  // the gist may follow another question straight away (it closes the show); other questions need a line in between
  for (let i = 1; i < p.beats.length; i++) if (p.beats[i].t !== 'gist' && isQuestion(p.beats[i]) && isQuestion(p.beats[i - 1])) bad(`two questions in a row at ${i}`);

  p.beats.forEach((b, i) => {
    if (b.t === 'q' || b.t === 'gist') {
      if (b.options.length < 3 || new Set(b.options).size !== b.options.length) bad(`question ${i} needs 3+ distinct options`);
    }
    if (b.t === 'tf' && !b.statement.trim()) bad(`tf ${i} without a statement`);
    if (b.t === 'hear3') {
      const src = p.beats.slice(0, i).find((x) => x.t === 'sl' && x.sl === b.line);
      if (!src) bad(`hear3 "${b.line}" is not an earlier Slovenian line`);
      const words = new Set(lineWords(b.line).map(bare));
      if (b.picks.length !== 3) bad(`hear3 "${b.line}" needs exactly 3 picks`);
      for (const w of b.picks) if (!words.has(bare(w))) bad(`hear3 pick "${w}" is not in "${b.line}"`);
      if (b.twins.length < 2) bad(`hear3 "${b.line}" needs 2+ twins`);
      for (const t of b.twins) {
        if (words.has(bare(t))) bad(`hear3 twin "${t}" is in the line`);
        const near = b.picks.some((w) => {
          const d = editDistance(bare(w), bare(t));
          return d >= 1 && d <= 2;
        });
        if (!near) bad(`hear3 twin "${t}" is not a near-twin of a pick`);
      }
      const chips = [...b.picks, ...b.twins].map(bare);
      if (new Set(chips).size !== chips.length) bad(`hear3 "${b.line}" has repeated chips`);
    }
  });
  return out;
}

export { GIST_QUESTION };
