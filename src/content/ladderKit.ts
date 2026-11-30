/**
 * Builders for the story question ladder beats (shared by stories.ts and the a1 unit files).
 * Type-only imports keep this file cycle-free.
 */
import type { Mood, Speaker, StoryBeat } from './stories.ts';

/** True/false statement in English. */
export const tf = (statement: string, answer: boolean, why?: string): StoryBeat => ({ t: 'tf', statement, answer, why });

/**
 * "Which part means 'meaning'?". Write the line with `|` between chunks and `*` around the answer chunk:
 * chunk('luka', 'Naravnost, | potem | *levo.*', 'Straight ahead, then left.', 'left').
 */
export function chunk(who: Speaker, marked: string, en: string, meaning: string): StoryBeat {
  const parts = marked.split('|').map((p) => p.trim());
  const hit = parts.find((p) => p.startsWith('*') && p.endsWith('*'));
  const chunks = parts.map((p) => p.replace(/^\*|\*$/g, ''));
  return { t: 'chunk', who, sl: chunks.join(' '), en, chunks, meaning, answer: hit ? hit.slice(1, -1) : '' };
}

/** "Select the missing phrase": `phrase` must appear in `sl`. */
export const missing = (who: Speaker, sl: string, en: string, phrase: string, typo: string, wrong: string[], why?: string): StoryBeat => ({ t: 'missing', who, sl, en, phrase, typo, wrong, why });

/** Inference question. First option is correct. */
export const why = (q: string, options: string[], because?: string): StoryBeat => ({ t: 'why', q, options, because });

/** "Form the sentence you hear", with decoy tiles. */
export const hear = (who: Speaker, sl: string, en: string, extra: string[]): StoryBeat => ({ t: 'hear', who, sl, en, extra });

/** The speaker's expression for a line (or a line-shaped ladder beat): feel('happy', line('nika', 'Živjo!', 'Hi!')). */
export const feel = (mood: Mood, beat: StoryBeat): StoryBeat => ({ ...beat, mood } as StoryBeat);
