import type { CastId } from '../characters/names.ts';
import type { VoiceId } from '../lib/voices.ts';
import { A1_PODCASTS } from './a1/index.ts';
import { A2_PODCASTS } from './a2/index.ts';
import { VOCAB_BY_ID } from './vocab.ts';

/**
 * Radio episodes ("Radio Zlatko"), Duolingo-radio style: an audio show hosted by Zlatko in English, with the
 * cast speaking Slovenian.
 *  1. Warm-up: Zlatko introduces the key words, a second voice reads each twice in mixed order, then the
 *     learner matches the sounds to their English meaning (audio match pairs).
 *  2. Playback with no transcript: a studio scene, the speaking guest in a round bubble.
 *  3. Question beats pause playback: multiple choice, "select 3 words you hear", true/false, and a final
 *     gist question in Slovenian (with an English gloss).
 *  4. Results, then the full transcript.
 * Mostly English at A1, so it can carry culture, the city, and the Zlatorog legend without risky Slovenian.
 *
 * Host lines may contain Slovenian bits as {slovenian|english}: they show as tappable words and are spoken
 * by Zlatko's Slovenian voice, while the rest is spoken by his English voice (see podcastParts).
 * Slovenian lines are short and high-confidence; all are in REVIEW.md with verified: false.
 */

export type PodcastBeat =
  /** Zlatko speaking English (with optional {sl|en} bits). */
  | { t: 'host'; text: string }
  /** Someone speaking Slovenian, with its English meaning. */
  | { t: 'sl'; who: CastId | 'zlatko'; sl: string; en: string }
  /** A quick question: playback pauses until it's answered. First option is correct. */
  | { t: 'q'; q: string; options: string[] }
  /**
   * "Select 3 words you hear": `line` is the Slovenian of an earlier `sl` beat (replayed in its speaker's voice),
   * `picks` are 3 words of it, `twins` near-twin decoys that are not in the line.
   */
  | { t: 'hear3'; line: string; picks: string[]; twins: string[] }
  /** True or false: an English statement about what was just heard. */
  | { t: 'tf'; statement: string; answer: boolean }
  /** The final question, always GIST_QUESTION (in Slovenian, with its gloss). First option is correct. */
  | { t: 'gist'; options: string[] };

export type QuestionBeat = Extract<PodcastBeat, { t: 'q' | 'hear3' | 'tf' | 'gist' }>;
export const QUESTION_KINDS = ['q', 'hear3', 'tf', 'gist'] as const;
export const isQuestion = (b: PodcastBeat): b is QuestionBeat => (QUESTION_KINDS as readonly string[]).includes(b.t);

/** The gist question every episode ends with, spoken by Zlatko's Slovenian voice. */
export const GIST_QUESTION = { sl: 'O čem je bila oddaja?', en: 'What was the show about?' };
/** Zlatko's line before the warm-up words (spoken by his English voice). */
export const WARMUP_INTRO = 'But first, here are a few words you should know.';

/** A warm-up word: a vocab id, or an inline word for episodes whose key words are not in the course yet. */
export type WarmupWord = string | { id: string; sl: string; en: string };

export interface Podcast {
  id: string;
  episode: number;
  title: string;
  blurb: string;
  guest: CastId;
  after: string; // lesson id that unlocks it (its node sits right after that lesson)
  words: string[];
  /** 3–4 key words for the warm-up (read twice each, then matched by sound). */
  warmup: WarmupWord[];
  beats: PodcastBeat[];
  verified: boolean;
}

const H = (text: string): PodcastBeat => ({ t: 'host', text });
const SL = (who: CastId | 'zlatko', sl: string, en: string): PodcastBeat => ({ t: 'sl', who, sl, en });
const Q = (q: string, options: string[]): PodcastBeat => ({ t: 'q', q, options });
const HEAR3 = (line: string, picks: string[], twins: string[]): PodcastBeat => ({ t: 'hear3', line, picks, twins });
const TF = (statement: string, answer: boolean): PodcastBeat => ({ t: 'tf', statement, answer });
const GIST = (options: string[]): PodcastBeat => ({ t: 'gist', options });
const P = (p: Omit<Podcast, 'verified'>): Podcast => ({ ...p, verified: false });

const BASE: Podcast[] = [
  P({
    id: 'pod-ti-vi',
    episode: 1,
    title: 'Ti or vi?',
    blurb: 'Two tiny words that decide how friendly you sound.',
    guest: 'marta',
    after: 'u1l3',
    words: ['kako_si', 'kako_ste', 'ti'],
    warmup: ['zivjo', 'dober_dan', 'kako_ste', 'nasvidenje'],
    beats: [
      H("Hi, I'm Zlatko, and this is the Slovingo podcast. Little stories about Slovenian, from a chamois who lives in Maribor."),
      H('Today: two little words that can save you from awkward moments.'),
      H('Both of them mean "you". The first one is {ti|you (informal)}.'),
      H('The second one is {vi|you (polite)}.'),
      H('Ti is for friends, kids, family, and other students. Listen to Nika from the dorm.'),
      SL('nika', 'Živjo! Kako si?', 'Hi! How are you?'),
      H('{Kako si|how are you}? Short and friendly. Now listen to my neighbour, Babica Marta.'),
      SL('marta', 'Dober dan! Kako ste?', 'Good day! How are you?'),
      HEAR3('Dober dan! Kako ste?', ['dober', 'kako', 'ste'], ['dobro', 'sta']),
      H('{Kako ste|how are you}? That one is polite. Use vi with older people, in shops, at the office, and with your professors.'),
      Q('Who would you greet with "Kako ste?"', ['Your professor', 'Your new friend from the dorm', 'A five-year-old kid']),
      H("A tip from the Erasmus students who came before you: if you're not sure, use vi. Nobody is ever offended by polite."),
      H('Often a Slovenian will offer to switch to ti. Then things get warmer. Nika, how do you say it?'),
      SL('nika', 'Lahko se tikava.', 'We can say ti to each other.'),
      H('Lahko se tikava. "We two can say ti." Hear that ending, -va? That is the dual, a verb form just for two people. Slovenian is one of the very few languages that still has it.'),
      TF('Nika wants Zlatko to keep saying vi to her.', false),
      H('One more thing. Vi is also for groups. Talking to a whole table of friends? {Kako ste|how are you all}? works for all of them.'),
      H("For exactly two people Slovenian has its own form again, but that's an episode for another day."),
      GIST(['When to say ti and when to say vi', 'How to order a coffee', 'The buses in Maribor']),
      H("That's it for today. Practise your ti and your vi, and I'll see you on the trail. {Nasvidenje|goodbye}!"),
    ],
  }),
  P({
    id: 'pod-zlatorog',
    episode: 2,
    title: 'The legend of Zlatorog',
    blurb: 'The golden-horned chamois of Triglav. Zlatko gets personal.',
    guest: 'marta',
    after: 'u2l5',
    words: [],
    warmup: [
      { id: 'rog', sl: 'rog', en: 'horn' },
      { id: 'zgodba', sl: 'zgodba', en: 'story' },
      { id: 'lovec', sl: 'lovec', en: 'hunter' },
      { id: 'roza', sl: 'roža', en: 'flower' },
    ],
    beats: [
      H('Welcome back to the Slovingo podcast. Today is a special episode, because today is about me. Well, sort of.'),
      H("Not far from Bled stands Triglav, the highest mountain in Slovenia. It's so important that it's on the Slovenian flag."),
      H('The people of the valleys have an old story about it. Babica Marta knows it best. Marta?'),
      SL('marta', 'Seveda. To je stara zgodba.', 'Of course. This is an old story.'),
      H('Long ago, the land under Triglav was green. Meadows, flowers and gardens everywhere.'),
      H('It belonged to the {Bele žene|the White Ladies}, kind fairies who helped the people in the valleys.'),
      H('And they had a guardian. A white chamois with golden horns.'),
      SL('marta', 'Zlatorog ima zlate roge.', 'Zlatorog has golden horns.'),
      HEAR3('Zlatorog ima zlate roge.', ['ima', 'zlate', 'roge'], ['zlata', 'rogi']),
      H('{Zlatorog|Goldhorn}. Zlat means golden, rog means horn. His horns were the key to a treasure, hidden deep inside a mountain.'),
      Q('What does "Zlatorog" mean?', ['Golden horn', 'White mountain', 'Old story']),
      H('In the valley of Trenta lived a young hunter. He loved a girl, and she loved him.'),
      H('Then a rich merchant came from Venice, with gold and jewels for her. And the girl began to tease the hunter.'),
      H('Bring me Triglav roses, she said, then I will know you love me. But it was winter. No roses grow in the snow.'),
      H('So the hunter made a terrible plan. If he had the golden horns, he would have the treasure. And then he would be richer than any merchant.'),
      SL('marta', 'Lovec je hotel zlato.', 'The hunter wanted gold.'),
      TF('Marta says the hunter wanted gold.', true),
      H("He climbed high up the mountain, and he shot Zlatorog. Don't worry. It's a legend. I'm fine."),
      H('Where his blood fell on the snow, red flowers grew. The Triglav roses. Zlatorog ate one, and he was healed at once.'),
      SL('marta', 'Iz krvi so zrasle rože.', 'Flowers grew from the blood.'),
      H('Then he turned around. His golden horns flashed in the sun, so bright that the hunter was blinded. He lost his footing, and fell from the cliff.'),
      H('The {Soča|the Soča river} carried him down the valley, back to the girl. In his hand, he held a Triglav rose.'),
      H('And Zlatorog? He was so angry at what people had done, that he tore the beautiful gardens apart with his horns.'),
      H("That's why the land under Triglav is bare rock today. The White Ladies left, and Zlatorog was never seen again."),
      SL('marta', 'Konec.', 'The end.'),
      Q('According to the legend, why is the land under Triglav so rocky?', ['Zlatorog tore the gardens apart', 'The hunter built a castle there', 'The merchant took the stones to Venice']),
      GIST(['The legend of Zlatorog', 'Skiing on Triglav', 'A café in Maribor']),
      H('Some people say he is still up there, somewhere above the clouds. Me? I moved to Maribor. Better coffee.'),
      H('Next time you hike near Triglav, look up. If you see something golden, say hello. He is very, very old, so use vi: {Dober dan|good day}!'),
      H('{Nasvidenje|goodbye}!'),
    ],
  }),
  P({
    id: 'pod-bus',
    episode: 3,
    title: 'On the bus with Luka',
    blurb: 'Tickets, stops, and the magic question "kje je".',
    guest: 'luka',
    after: 'u3l2',
    words: ['vozovnica', 'kje', 'postaja', 'naravnost', 'levo', 'desno'],
    warmup: ['vozovnica', 'postaja', 'levo', 'desno'],
    beats: [
      H("Hi, it's Zlatko, and this is the Slovingo podcast. Today I'm on a city bus in Maribor with my friend Luka. He drives it."),
      SL('luka', 'Dober dan!', 'Good day!'),
      H('Luka says {dober dan|good day} to everyone who gets on. It is polite to say it back.'),
      H('Then there is the ticket. In Slovenian, a ticket is a {vozovnica|ticket}.'),
      SL('luka', 'Eno vozovnico, prosim.', 'One ticket, please.'),
      H('Did you hear it? Vozovnica turns into vozovnico when it is the thing you ask for. Same as {kava|coffee} and {kavo|coffee} at the bakery.'),
      HEAR3('Eno vozovnico, prosim.', ['eno', 'vozovnico', 'prosim'], ['ena', 'vozovnica']),
      H('Now, you are lost. It happens to everyone in the first week. The magic question is {kje je|where is}.'),
      SL('luka', 'Kje je postaja?', 'Where is the stop?'),
      H('Kje je postaja. Kje je univerza. Kje je pekarna. And the answer might sound like this.'),
      SL('luka', 'Naravnost, potem levo.', 'Straight ahead, then left.'),
      TF('Luka says: first left, then straight ahead.', false),
      H('{Naravnost|straight ahead}, straight ahead. {Levo|left}, left. And {desno|right}, right.'),
      Q('Luka says "Desno, potem naravnost." Where do you go first?', ['Right', 'Left', 'Straight ahead']),
      H('A tip: Maribor is not huge. The centre, the Drava river and the old town of Lent are close together, so you can walk to a lot of places.'),
      H('And if someone answers too fast, you know what to say: {Počasi, prosim|slowly, please}.'),
      Q('Someone gives you directions too fast. What do you say?', ['Počasi, prosim.', 'Lahko noč.', 'Še kaj?']),
      GIST(['Taking the bus and asking the way', 'Ordering at the bakery', 'The legend of Zlatorog']),
      SL('luka', 'Nasvidenje!', 'Goodbye!'),
      H('Luka has a bus to drive. Thanks, Luka! See you next time, everyone. {Nasvidenje|goodbye}!'),
    ],
  }),
  P({
    id: 'pod-maribor',
    episode: 4,
    title: 'Nika’s Maribor',
    blurb: 'Lent, the oldest vine in the world, and Pohorje.',
    guest: 'nika',
    after: 'u4l6',
    words: ['jutri', 'na_kavo', 'lep_vikend'],
    warmup: ['jutri', 'gremo', 'na_kavo', 'lep_vikend'],
    beats: [
      H("Hi! It's Zlatko, with the last episode of this season. Today Nika shows us her Maribor."),
      SL('nika', 'Živjo! Dobrodošli v Mariboru.', 'Hi! Welcome to Maribor.'),
      H('Maribor is the second biggest city in Slovenia. About a hundred thousand people live here, and lots of them are students.'),
      H('Nika, where do you take new Erasmus students first?'),
      SL('nika', 'Na Lent.', 'To Lent.'),
      TF('Nika takes new Erasmus students to Pohorje first.', false),
      H('Lent is the old part of town, along the Drava river. There is a vine there that is more than four hundred years old. The oldest vine in the world.'),
      H('In Slovenian it is called the {Stara trta|the Old Vine}.'),
      Q('What is special about Lent?', ["It has the world's oldest vine", 'It is a ski slope', 'It is the main train station']),
      H('Every summer, Festival Lent brings concerts and street food all along the river.'),
      H('And the big green hill behind the city?'),
      SL('nika', 'To je Pohorje.', 'That is Pohorje.'),
      H('Pohorje. Forests and hiking trails, and in winter, skiing. Right at the edge of the city.'),
      SL('nika', 'Jutri gremo na Pohorje.', 'Tomorrow we are going to Pohorje.'),
      HEAR3('Jutri gremo na Pohorje.', ['jutri', 'gremo', 'pohorje'], ['jutro', 'greva']),
      H('{Gremo|we go}. One word for "we go". Slovenian puts the person into the ending of the verb, so you often do not need the word "we" at all.'),
      H('Nika, last question. What is the most useful sentence for an Erasmus student?'),
      SL('nika', 'Gremo na kavo?', 'Shall we go for a coffee?'),
      H('Gremo na kavo. In Slovenia, coffee is not just a drink, it is a meeting. You can sit for an hour with one cup, and nobody will rush you.'),
      Q('A classmate asks "Gremo na kavo?" What are they asking?', ['If you want to go for a coffee', 'If you have a key', 'Where the library is']),
      GIST(['Places to see in Maribor', 'How to buy a bus ticket', 'The colours of the flag']),
      SL('nika', 'Lep vikend!', 'Have a nice weekend!'),
      H('{Lep vikend|have a nice weekend}! Thanks for listening. Keep your streak going, and I will see you on the trail. {Nasvidenje|goodbye}!'),
    ],
  }),
];

export const PODCASTS: Podcast[] = [...BASE, ...A1_PODCASTS, ...A2_PODCASTS];

export const PODCAST_BY_ID: Record<string, Podcast> = Object.fromEntries(PODCASTS.map((p) => [p.id, p]));

export interface AudioPart {
  voice: VoiceId;
  text: string;
}

const GLOSS = /\{([^|{}]+)\|([^{}]+)\}/g;

/** The audio clips one beat is made of, in order. Host lines split into English and Slovenian parts. */
export function podcastParts(b: PodcastBeat): AudioPart[] {
  if (isQuestion(b)) return [];
  if (b.t === 'sl') return [{ voice: b.who, text: b.sl }];
  const out: AudioPart[] = [];
  let last = 0;
  for (const m of b.text.matchAll(GLOSS)) {
    const before = b.text.slice(last, m.index).replace(/^[\s.,!?;:]+/, '').trim();
    if (/[a-z0-9]/i.test(before)) out.push({ voice: 'zlatko_en', text: before });
    out.push({ voice: 'zlatko', text: m[1] });
    last = m.index! + m[0].length;
  }
  const rest = b.text.slice(last).replace(/^[\s.,!?;:]+/, '').trim();
  if (/[a-z0-9]/i.test(rest)) out.push({ voice: 'zlatko_en', text: rest });
  return out;
}

/** Every Slovenian bit an episode contains (for REVIEW.md). */
export function podcastSlovenian(p: Podcast): { sl: string; en: string }[] {
  const out: { sl: string; en: string }[] = [];
  for (const b of p.beats) {
    if (b.t === 'sl') out.push({ sl: b.sl, en: b.en });
    if (b.t === 'host') for (const m of b.text.matchAll(GLOSS)) out.push({ sl: m[1], en: m[2] });
    if (b.t === 'hear3') for (const w of b.twins) out.push({ sl: w, en: `decoy in "select 3 words you hear" (${b.line})` });
    if (b.t === 'gist') out.push(GIST_QUESTION);
  }
  for (const w of warmupWords(p)) out.push({ sl: w.sl, en: `warm-up word: ${w.en}` });
  return out;
}

/** The warm-up words of an episode, resolved to Slovenian + English. */
export function warmupWords(p: Podcast): { id: string; sl: string; en: string }[] {
  return p.warmup.flatMap((w) => {
    if (typeof w !== 'string') return [w];
    const v = VOCAB_BY_ID[w];
    return v ? [{ id: v.id, sl: v.sl, en: v.en }] : [];
  });
}

/** Clips the radio needs besides the episode beats: warm-up intro and words, the gist question. */
export function radioExtraParts(p: Podcast): AudioPart[] {
  return [
    { voice: 'zlatko_en', text: WARMUP_INTRO },
    ...warmupWords(p).map((w): AudioPart => ({ voice: 'narrator', text: w.sl })),
    { voice: 'zlatko', text: GIST_QUESTION.sl },
  ];
}
