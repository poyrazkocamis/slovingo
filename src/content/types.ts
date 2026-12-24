import type { UnitColor } from './unitColors';
/**
 * Content schema: units → lessons → exercise specs.
 * Vocabulary and sentences live in banks and are referenced by id.
 * Every item carries `verified: false` until a native speaker has checked it (see content/REVIEW.md).
 */
import type { CastId } from '../characters/names.ts';
import type { PicId } from './picIds.ts';

export type Gender = 'm' | 'f' | 'n';
export type Pos = 'noun' | 'verb' | 'adj' | 'adv' | 'num' | 'pron' | 'prep' | 'phrase' | 'interj';

export interface Word {
  id: string;
  sl: string;
  en: string;
  slAlts?: string[]; // other accepted Slovenian spellings
  enAlts?: string[]; // other accepted English translations
  gender?: Gender;
  pos: Pos;
  notes?: string;
  pic?: PicId;
  verified: boolean;
}

export interface Sentence {
  id: string;
  sl: string;
  en: string;
  slAlts?: string[];
  enAlts?: string[];
  words: string[]; // word ids it practises (for SRS)
  notes?: string;
  verified: boolean;
}

export type Dir = 'sl-en' | 'en-sl';

export interface DialogueLine {
  who: CastId | 'you';
  sl: string;
  en: string;
}

export type ExerciseSpec =
  | { type: 'teach'; word: string }
  | { type: 'pick'; word: string } // "Which one is 'X'?": Slovenian option cards (with pictures if available)
  | { type: 'meaning'; word: string } // Slovenian prompt → choose English meaning
  | { type: 'choose'; sentence: string; dir: Dir; wrong: string[] } // pick the correct translation of a sentence
  | { type: 'tiles'; sentence: string; dir: Dir }
  | { type: 'type'; word?: string; sentence?: string; dir: Dir }
  | { type: 'match'; words: string[] }
  /** Match pairs by ear (needs audio; words without a voice clip are dropped, falls back to `match`). */
  | { type: 'matchAudio'; words: string[] }
  | { type: 'listen'; word?: string; sentence?: string }
  | { type: 'speak'; sentence: string } // read a Slovenian sentence out loud (needs speech recognition)
  | { type: 'hearTiles'; sentence: string } // hear Slovenian, rebuild it from tiles (needs audio)
  | { type: 'dictation'; word?: string; sentence?: string } // hear Slovenian, type it (needs audio)
  /** Fill in the blank: `gap` is the word to blank (default: picked by the engine); `wrong` overrides the near-form distractors. */
  | { type: 'gap'; sentence: string; gap?: string; wrong?: string[] }
  /** Two blanks, options are pairs ("first … second"). */
  | { type: 'gap2'; sentence: string; gaps?: [string, string]; wrong?: [string, string][] }
  /** Type the number: a giant digit (`n`) or a price (`n €`, only 1, 2 and 5+), written out in Slovenian. */
  | { type: 'number'; n: number; price?: boolean }
  /** Right or wrong: does this Slovenian mean that English? (`hear`: the Slovenian is only heard) */
  | { type: 'judge'; word?: string; sentence?: string; hear?: boolean }
  /** Spell a word from letter tiles, č š ž included (`hear`: from its sound instead of its English) */
  | { type: 'spell'; word: string; hear?: boolean }
  | {
      type: 'dialogue';
      cast: CastId;
      lines: DialogueLine[]; // shown in order; the learner then picks the reply
      prompt: string; // English instruction, e.g. "Reply: tell Gregor that's all"
      options: string[]; // Slovenian replies; first is correct (shuffled at runtime)
      reply: string; // English gloss of the correct reply
      words: string[];
      /** practice rounds: 'listen' hides what the cast says (you only hear it), 'build' has you build the reply from tiles */
      mode?: 'listen' | 'build';
    };

export interface Lesson {
  id: string;
  title: string;
  subtitle: string;
  tip?: string; // grammar tip id shown before the lesson (first time)
  newWords: string[];
  exercises: ExerciseSpec[];
  cast?: CastId; // character featured on the lesson node
  review?: boolean; // generated unit review (see engine/unitReview.ts)
}

export interface Unit {
  id: string;
  index: number;
  title: string;
  description: string;
  region: RegionId;
  /** unit colour on the map (tokens `--unit-<color>` in tokens.css, see unitColors.ts) */
  color: UnitColor;
  lessons: Lesson[];
  planned?: string[]; // titles of lessons not authored yet (shown as locked trail nodes)
  /** extra guidebook sections that aren't tied to a lesson (grammar deep dives, "good to know" info) */
  guide?: string[];
  /** CEFR section this unit belongs to (section banner on the map) */
  section?: number;
}

export type RegionId = 'ljubljana' | 'bled' | 'piran' | 'maribor';

/**
 * A guidebook page section (Duolingo-style "tips"). Text supports two marks:
 *   **ending**      highlighted (e.g. the part of a word that changes)
 *   {slovenian|en}  tappable Slovenian word with its meaning
 */
export interface Tip {
  id: string;
  title: string;
  /** grammar = how the language works; info = "good to know" about life and culture */
  kind?: 'grammar' | 'info';
  body: string[]; // short paragraphs
  table?: { caption?: string; head: string[]; rows: string[][] };
  examples: { sl: string; en: string; note?: string }[];
  /** a short highlighted box under the tip */
  callout?: string;
  verified: boolean;
}
