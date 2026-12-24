import type { CastId } from '../characters/names';
import type { DialogueLine, Word } from '../content/types';
import type { PicId } from '../content/picIds';

export interface Option {
  id: string;
  label: string;
  pic?: PicId;
  speak?: string; // Slovenian text to read aloud when tapped
  gloss?: string; // what this option means in the other language (shown when it was picked wrongly)
}

/** A fill-in-the-blank option: the word(s) it drops into the blank(s), in order. */
export interface GapOption extends Option {
  fills: string[];
}

interface Base {
  key: string; // unique within a session
  words: string[]; // word ids practised (SRS)
  review?: boolean; // interleaved review of an older word
  fresh?: boolean; // a sentence made on the spot from a pattern: not one of the course's fixed sentences
  meaning?: string; // English meaning, shown in the correct footer after listening exercises
}

export type Exercise = Base &
  (
    /** `badge`: replaces "New word" (a sentence-pattern example card is not a new word and gets no SRS card) */
    | { kind: 'teach'; word: Word; badge?: string }
    | { kind: 'say'; text: string; mood: 'cheer' | 'fix' } // Zlatko peeks in between exercises
    | { kind: 'choice'; title: string; prompt: string; speak?: string; options: Option[]; answerId: string; layout: 'cards' | 'list'; answerText: string }
    | { kind: 'tiles'; title: string; prompt: string; promptLang: 'sl' | 'en'; speak?: string; tiles: { id: string; text: string }[]; accepted: string[]; audioOnly?: boolean }
    | { kind: 'type'; title: string; prompt: string; promptLang: 'sl' | 'en'; speak?: string; accepted: string[]; answerLang: 'sl' | 'en'; audioOnly?: boolean }
    | { kind: 'match'; title: string; pairs: { id: string; sl: string; en: string }[] }
    /** Match pairs by ear: sound cards (Slovenian, no text until matched) against English words. */
    | { kind: 'matchAudio'; title: string; pairs: { id: string; sl: string; en: string }[] }
    | { kind: 'speak'; title: string; text: string; en: string; accepted: string[] } // say it out loud (speech recognition)
    | { kind: 'listen'; title: string; speak: string; options: Option[]; answerId: string; answerText: string }
    | { kind: 'gap' | 'gap2'; title: string; parts: string[]; options: GapOption[]; answerId: string; answerText: string } // parts.length = blanks + 1
    | { kind: 'number'; title: string; display: string; price: boolean; accepted: string[]; en: string } // giant digit or price, typed out in Slovenian
    /** Right or wrong: is `claim` what `sl` means? answerId is 'yes' or 'no'; `meaning` holds the real English. */
    | { kind: 'judge'; title: string; sl: string; claim: string; answerId: 'yes' | 'no'; audioOnly?: boolean }
    /** Spell a word from letter tiles. `prompt` is its English (hidden when `audioOnly`). */
    | { kind: 'spell'; title: string; prompt: string; pic?: PicId; speak: string; letters: { id: string; text: string }[]; accepted: string[]; audioOnly?: boolean }
    /** `mode`: 'listen' hides the cast's text until you have answered; 'build' takes the reply from `tiles` (checked against `accepted`). */
    | { kind: 'dialogue'; title: string; cast: CastId; lines: DialogueLine[]; prompt: string; options: Option[]; answerId: string; answerText: string; reply: string; mode?: 'listen' | 'build'; tiles?: { id: string; text: string }[]; accepted?: string[] }
  );

export type ExerciseKind = Exercise['kind'];
