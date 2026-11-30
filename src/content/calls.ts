import type { CastId } from '../characters/names.ts';
import type { Mood } from './stories.ts';

/**
 * Phone calls with the cast: a cheap cousin of a video call with an AI character.
 * A cast member rings (incoming-call screen, synthesised ringtone, answer / "later"), says short lines in their
 * own pre-rendered voice while their face lip-syncs, and the learner answers by tapping one of 3 replies.
 * An off reply gets an in-call reaction ("Kaj?" and a confused face) and a retry: never a red X.
 * A call lasts about 60–90 s. Afterwards: a transcript with translations, XP, and the words go into SRS.
 *
 * Accuracy first: short, common, high-confidence lines that reuse what the unit taught. Off replies are real
 * Slovenian that simply doesn't fit the moment. Everything is listed in REVIEW.md with verified: false.
 * The learner is "Alex", as in the stories (male: "rad imam").
 */

export type CallBeat =
  /** The caller says a line (in their voice). */
  | { t: 'line'; sl: string; en: string; mood?: Mood }
  /** The learner replies: `prompt` is the English task, `options[0]` is the fitting reply, `en` its meaning. */
  | { t: 'reply'; prompt: string; options: string[]; en: string };

export interface Call {
  id: string;
  cast: CastId;
  title: string;
  blurb: string;
  /** Lesson id that unlocks it (its map node sits right after that lesson). */
  after: string;
  /** Vocab ids practised (SRS). */
  words: string[];
  beats: CallBeat[];
  verified: boolean;
}

/** What the caller says after an off reply: the first miss, then any later one on the same reply. */
export const CONFUSED: { sl: string; en: string }[] = [
  { sl: 'Kaj?', en: 'What?' },
  { sl: 'Kaj? Ne razumem.', en: "What? I don't understand." },
];

const line = (sl: string, en: string, mood?: Mood): CallBeat => ({ t: 'line', sl, en, mood });
const reply = (prompt: string, options: string[], en: string): CallBeat => ({ t: 'reply', prompt, options, en });
const C = (c: Omit<Call, 'verified'>): Call => ({ ...c, verified: false });

export const CALLS: Call[] = [
  C({
    id: 'call-luka',
    cast: 'luka',
    title: 'The bus is late',
    blurb: 'Luka rings while you wait at the stop.',
    after: 'u3l3',
    words: ['zivjo', 'kje', 'postaja', 'avtobus', 'deset', 'center', 'vozovnica', 'adijo'],
    beats: [
      line('Halo, tukaj Luka!', "Hello, it's Luka!", 'happy'),
      reply('Say hi back', ['Živjo, Luka!', 'Lahko noč!', 'Dober tek!'], 'Hi, Luka!'),
      line('Kje si, Alex?', 'Where are you, Alex?', 'talking'),
      reply('Say you are at the bus stop', ['Na postaji sem.', 'Ime mi je Alex.', 'Kava je dobra.'], 'I am at the stop.'),
      line('Avtobus zamuja.', 'The bus is late.', 'sad'),
      line('Deset minut.', 'Ten minutes.', 'neutral'),
      reply('Tell him it is no problem', ['Ni problema.', 'Koliko stane?', 'Dobro jutro!'], 'No problem.'),
      line('Greš v center?', 'Are you going to the centre?', 'talking'),
      reply('Say yes, to the centre', ['Ja, v center.', 'Dober večer!', 'Pet evrov.'], 'Yes, to the centre.'),
      line('Imaš vozovnico?', 'Do you have a ticket?', 'talking'),
      reply('Say yes, you have one', ['Ja, imam.', 'Levo, potem desno.', 'Me veseli!'], 'Yes, I do.'),
      line('Super. Se vidiva!', 'Great. See you!', 'happy'),
      reply('Say bye', ['Adijo, Luka!', 'Dobro jutro!', 'Izvolite.'], 'Bye, Luka!'),
    ],
  }),
  C({
    id: 'call-nika',
    cast: 'nika',
    title: 'Coffee on Lent',
    blurb: 'Nika wants to meet by the river.',
    after: 'u6l4',
    words: ['zivjo', 'kaj_delas', 'poslusam', 'glasba', 'kava', 'pet', 'rad_imam', 'caj', 'adijo'],
    beats: [
      line('Živjo, Alex! Tukaj Nika.', "Hi, Alex! It's Nika.", 'happy'),
      reply('Say hi and ask how she is', ['Živjo, Nika! Kako si?', 'Račun, prosim.', 'Lahko noč!'], 'Hi, Nika! How are you?'),
      line('Dobro, hvala! Kaj delaš?', 'Good, thanks! What are you doing?', 'talking'),
      reply('Say you are listening to music', ['Poslušam glasbo.', 'Kozarec vode, prosim.', 'Avtobus zamuja.'], 'I am listening to music.'),
      line('Greva na kavo?', 'Shall we go for a coffee?', 'talking'),
      reply('Say yes, gladly', ['Ja, z veseljem!', 'Dober tek!', 'Kje je postaja?'], 'Yes, gladly!'),
      line('Na Lentu, ob petih?', 'On Lent, at five?', 'neutral'),
      reply('Say yes, at five', ['Ja, ob petih.', 'Pet evrov.', 'Levo, potem desno.'], 'Yes, at five.'),
      line('Imaš rad kavo?', 'Do you like coffee?', 'talking'),
      reply('Say yes, you like coffee', ['Ja, rad imam kavo.', 'Gledam film.', 'Eno pivo, prosim.'], 'Yes, I like coffee.'),
      line('Jaz imam rada čaj.', 'I like tea.', 'happy'),
      line('Se vidiva na Lentu!', 'See you on Lent!', 'happy'),
      reply('Say bye', ['Adijo, Nika!', 'Dobro jutro!', 'Izvolite.'], 'Bye, Nika!'),
    ],
  }),
];

export const CALL_BY_ID: Record<string, Call> = Object.fromEntries(CALLS.map((c) => [c.id, c]));

/** Every line of a call in speaking order (caller's lines and the fitting replies), for audio and REVIEW.md. */
export function callLines(c: Call): { who: CastId | 'you'; sl: string; en: string }[] {
  return c.beats.map((b) => (b.t === 'line' ? { who: c.cast, sl: b.sl, en: b.en } : { who: 'you' as const, sl: b.options[0], en: b.en }));
}
