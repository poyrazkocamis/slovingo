/**
 * Section 2 (A2) units, one file per unit (same shape as the a1 files): words, sentences, guidebook tips,
 * the unit with its lessons, and its stories and podcast episodes. See CURRICULUM.md for the plan (units 13 to 28).
 */
import type { Sentence, Tip, Unit, Word } from '../types.ts';
import type { Story } from '../stories.ts';
import type { Podcast } from '../podcasts.ts';
import * as u13 from './u13.ts';

const UNITS_A2 = [u13];

export const A2_WORDS: Word[] = UNITS_A2.flatMap((u) => u.words);
export const A2_SENTENCES: Sentence[] = UNITS_A2.flatMap((u) => u.sentences);
export const A2_TIPS: Tip[] = UNITS_A2.flatMap((u) => u.tips);
export const A2_UNITS: Unit[] = UNITS_A2.map((u) => u.unit);
export const A2_STORIES: Story[] = UNITS_A2.flatMap((u) => u.stories);
export const A2_PODCASTS: Podcast[] = UNITS_A2.flatMap((u) => u.podcasts as Podcast[]);
