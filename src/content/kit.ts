/**
 * Small helpers for writing course content (lessons, words, sentences, tips, stories, podcasts).
 * Content files import these so every unit reads the same way. Type-only imports keep this file cycle-free.
 */
import type { CastId } from '../characters/names.ts';
import type { ExerciseSpec, Lesson, Sentence, Tip, Word, DialogueLine } from './types.ts';
import type { Speaker, Story, StoryBeat } from './stories.ts';
import type { Podcast, PodcastBeat } from './podcasts.ts';

// ── banks ──
export const W = (w: Omit<Word, 'verified'>): Word => ({ ...w, verified: false });
export const S = (s: Omit<Sentence, 'verified'>): Sentence => ({ ...s, verified: false });
export const T = (t: Omit<Tip, 'verified'>): Tip => ({ ...t, verified: false });

// ── lesson exercise specs ──
export const teach = (word: string): ExerciseSpec => ({ type: 'teach', word });
export const pick = (word: string): ExerciseSpec => ({ type: 'pick', word });
export const meaning = (word: string): ExerciseSpec => ({ type: 'meaning', word });
export const tiles = (sentence: string, dir: 'sl-en' | 'en-sl'): ExerciseSpec => ({ type: 'tiles', sentence, dir });
export const typeW = (word: string): ExerciseSpec => ({ type: 'type', word, dir: 'en-sl' });
export const typeS = (sentence: string, dir: 'sl-en' | 'en-sl' = 'en-sl'): ExerciseSpec => ({ type: 'type', sentence, dir });
/** Fill in the blank: blank `gap` in the sentence; distractors are near-forms unless `wrong` is given. */
export const fill = (sentence: string, gap: string, wrong?: string[]): ExerciseSpec => ({ type: 'gap', sentence, gap, wrong });
/** Two blanks; options are pairs. */
export const fill2 = (sentence: string, gaps: [string, string], wrong?: [string, string][]): ExerciseSpec => ({ type: 'gap2', sentence, gaps, wrong });
/** Type the number: digit n, or n euros as a price (see content/numbers.ts for which prices exist). */
export const num = (n: number, price = false): ExerciseSpec => ({ type: 'number', n, price });
export const match = (...words: string[]): ExerciseSpec => ({ type: 'match', words });
export const listenW = (word: string): ExerciseSpec => ({ type: 'listen', word });
export const listenS = (sentence: string): ExerciseSpec => ({ type: 'listen', sentence });
export const choose = (sentence: string, dir: 'sl-en' | 'en-sl', wrong: string[]): ExerciseSpec => ({ type: 'choose', sentence, dir, wrong });
/** A short scene: the cast member says `lines`, the learner picks the reply (first option is right). */
export const talk = (cast: CastId, lines: [CastId | 'you', string, string][], prompt: string, options: string[], reply: string, words: string[]): ExerciseSpec => ({
  type: 'dialogue',
  cast,
  lines: lines.map(([who, sl, en]): DialogueLine => ({ who, sl, en })),
  prompt,
  options,
  reply,
  words,
});
export const lesson = (l: Lesson) => l;

// ── stories ──
export const line = (who: Speaker, sl: string, en: string): StoryBeat => ({ t: 'line', who, sl, en });
export const ask = (q: string, options: string[], why?: string): StoryBeat => ({ t: 'ask', q, options, why });
export const say = (prompt: string, options: string[], en: string): StoryBeat => ({ t: 'say', prompt, options, en });
export const gap = (who: Speaker, sl: string, en: string, g: string, wrong: string[], why?: string): StoryBeat => ({ t: 'gap', who, sl, en, gap: g, wrong, why });
export const pairs = (...words: string[]): StoryBeat => ({ t: 'pairs', words });
export { tf, chunk, missing, why, hear, feel } from './ladderKit.ts';
export const story = (s: Omit<Story, 'verified'>): Story => ({ ...s, verified: false });

// ── podcasts ──
export const host = (text: string): PodcastBeat => ({ t: 'host', text });
export const sl = (who: CastId | 'zlatko', text: string, en: string): PodcastBeat => ({ t: 'sl', who, sl: text, en });
export const q = (question: string, options: string[]): PodcastBeat => ({ t: 'q', q: question, options });
/** Radio "select 3 words you hear" on an earlier line. */
export const hear3 = (line: string, picks: string[], twins: string[]): PodcastBeat => ({ t: 'hear3', line, picks, twins });
/** Radio true/false statement (English). */
export const ptf = (statement: string, answer: boolean): PodcastBeat => ({ t: 'tf', statement, answer });
/** Radio final gist question (first option correct). */
export const gist = (options: string[]): PodcastBeat => ({ t: 'gist', options });
export const podcast = (p: Omit<Podcast, 'verified'>): Podcast => ({ ...p, verified: false });
