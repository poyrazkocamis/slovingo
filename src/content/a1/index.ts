/**
 * Section 1 (A1) units 5 to 12, one file per unit. Each exports its words, sentences, guidebook tips,
 * the unit with its lessons, and the stories and podcast episodes that sit on its part of the map.
 */
import type { Sentence, Tip, Unit, Word } from '../types.ts';
import type { Story } from '../stories.ts';
import type { Podcast } from '../podcasts.ts';
import * as u5 from './u5.ts';
import * as u6 from './u6.ts';
import * as u7 from './u7.ts';
import * as u8 from './u8.ts';
import * as u9 from './u9.ts';
import * as u10 from './u10.ts';
import * as u11 from './u11.ts';
import * as u12 from './u12.ts';

const UNITS_A1 = [u5, u6, u7, u8, u9, u10, u11, u12];

export const A1_WORDS: Word[] = UNITS_A1.flatMap((u) => u.words);
export const A1_SENTENCES: Sentence[] = UNITS_A1.flatMap((u) => u.sentences);
export const A1_TIPS: Tip[] = UNITS_A1.flatMap((u) => u.tips);
export const A1_UNITS: Unit[] = UNITS_A1.map((u) => u.unit);
export const A1_STORIES: Story[] = UNITS_A1.flatMap((u) => u.stories);
export const A1_PODCASTS: Podcast[] = UNITS_A1.flatMap((u) => u.podcasts as Podcast[]);
