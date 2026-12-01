import type { CastId } from '../characters/names.ts';
import { A1_STORIES } from './a1/index.ts';
import { A2_STORIES } from './a2/index.ts';
import { tf, chunk, missing, why, hear, feel } from './ladderKit.ts';

/**
 * Stories, Duolingo-style: a short scene read line by line (each speaker in their own voice),
 * with small challenges woven in: comprehension questions, "what do you say?", fill-the-gap,
 * and a match-the-pairs round at the end. They sit on the journey map after the lesson that
 * teaches their phrases, never block progress, and never cost hearts.
 *
 * Accuracy first: lines reuse sentences taught in the lessons; the few narrator lines are short,
 * common, high-confidence Slovenian (all listed in REVIEW.md, verified: false).
 * The learner is "Alex", an Erasmus student in Maribor: never the user's own name.
 */

export type Speaker = CastId | 'you' | 'narrator';

/**
 * How the speaker looks while saying a line (the head avatar beside the bubble).
 * Each mood maps to a cast sprite (src/assets/characters/<who>/<sprite>.webp, see `MOOD_SPRITE` in
 * characters/HeadAvatar.tsx). `talking` is the open-mouthed, animated face: questions, exclamations, news.
 * New expressions (shocked, smug, cross…) slot in by adding them here plus a fallback sprite in
 * `MOOD_FALLBACK`; once a character gets its own `<mood>.webp`, that art is used automatically.
 */
export const MOODS = ['neutral', 'happy', 'sad', 'talking'] as const;
export type Mood = (typeof MOODS)[number];

export type StoryBeat =
  /** A line of the story. */
  | { t: 'line'; who: Speaker; sl: string; en: string; mood?: Mood }
  /** Comprehension question in English. First option is correct. */
  | { t: 'ask'; q: string; options: string[]; why?: string }
  /** Pick what Alex says. First option is correct; it then appears as Alex's line. */
  | { t: 'say'; prompt: string; options: string[]; en: string }
  /** A line with one word missing: pick the word. `gap` must appear in `sl`. */
  | { t: 'gap'; who: Speaker; sl: string; en: string; gap: string; wrong: string[]; why?: string; mood?: Mood }
  /** Final round: tap the pairs (vocab ids). */
  | { t: 'pairs'; words: string[] }
  // ── the question ladder (feature 8) ──
  /** True or false? An English statement about the story so far. */
  | { t: 'tf'; statement: string; answer: boolean; why?: string }
  /** A story line split into chunks: "Which part means 'meaning'?". `chunks.join(' ')` is `sl`; `answer` is one chunk. */
  | { t: 'chunk'; who: Speaker; sl: string; en: string; chunks: string[]; meaning: string; answer: string; mood?: Mood }
  /** "Select the missing phrase": `phrase` is blanked in `sl`; `typo` is a look-alike (1–2 letters off); `wrong` are other options. */
  | { t: 'missing'; who: Speaker; sl: string; en: string; phrase: string; typo: string; wrong: string[]; why?: string; mood?: Mood }
  /** An inference question ("Why does X…?"). First option is correct; `because` shows once solved. */
  | { t: 'why'; q: string; options: string[]; because?: string }
  /** "Form the sentence you hear": the line's words plus `extra` decoy tiles; the built sentence fills a bubble. */
  | { t: 'hear'; who: Speaker; sl: string; en: string; extra: string[]; mood?: Mood };

/** The beat kinds added by the question ladder (each story uses at least two of them). */
export const LADDER_KINDS = ['tf', 'chunk', 'missing', 'why', 'hear'] as const;
export type LadderKind = (typeof LADDER_KINDS)[number];

export interface Story {
  id: string;
  title: string;
  blurb: string;
  cast: CastId; // on the cover and map
  after: string; // lesson id that unlocks it (its node sits right after that lesson)
  words: string[]; // vocab ids practised (SRS)
  beats: StoryBeat[];
  verified: boolean;
}

const L = (who: Speaker, sl: string, en: string): StoryBeat => ({ t: 'line', who, sl, en });
const ask = (q: string, options: string[], why?: string): StoryBeat => ({ t: 'ask', q, options, why });
const say = (prompt: string, options: string[], en: string): StoryBeat => ({ t: 'say', prompt, options, en });
const gap = (who: Speaker, sl: string, en: string, g: string, wrong: string[], why?: string): StoryBeat => ({ t: 'gap', who, sl, en, gap: g, wrong, why });
const pairs = (...words: string[]): StoryBeat => ({ t: 'pairs', words });

const S = (s: Omit<Story, 'verified'>): Story => ({ ...s, verified: false });

const BASE: Story[] = [
  // ── Unit 1 ───────────────────────────────────────────────
  S({
    id: 'story-nika',
    title: 'A new friend',
    blurb: 'First day on campus. Someone says hi.',
    cast: 'nika',
    after: 'u1l4',
    words: ['zivjo', 'ime_mi_je', 'me_veseli', 'studentka', 'adijo'],
    beats: [
      L('narrator', 'Alex je v Mariboru.', 'Alex is in Maribor.'),
      L('narrator', 'Alex je nov študent.', 'Alex is a new student.'),
      feel('happy', L('nika', 'Živjo!', 'Hi!')),
      say('Say hi back', ['Živjo!', 'Lahko noč!', 'Nasvidenje!'], 'Hi!'),
      feel('talking', chunk('nika', 'Jaz sem Nika. | Kako | ti je | *ime?*', "I'm Nika. What's your name?", 'name')),
      say('Tell Nika your name', ['Ime mi je Alex.', 'Kako ti je ime?', 'Jaz sem Nika.'], 'My name is Alex.'),
      feel('happy', L('nika', 'Me veseli, Alex!', 'Nice to meet you, Alex!')),
      ask('What did Nika want to know?', ["Alex's name", 'Where Alex is from', 'How much a coffee is']),
      feel('talking', L('nika', 'Kako si?', 'How are you?')),
      say('Answer, and ask her back', ['Dobro, hvala. In ti?', 'Dobro, hvala. In vi?', 'Koliko stane?'], 'Good, thanks. And you?'),
      feel('happy', hear('nika', 'Zelo dobro, hvala.', 'Very good, thanks.', ['dober', 'prosim'])),
      feel('neutral', gap('nika', 'Jaz sem študentka.', 'I am a student.', 'študentka', ['študent', 'pekarna'], 'Nika is a woman, so she uses the feminine form: študentka.')),
      ask('Why does Nika say "študentka" and not "študent"?', ['It is the feminine form', 'It is the plural', 'It means teacher']),
      tf('Nika is a teacher.', false, 'She says "Jaz sem študentka": she is a student, like Alex.'),
      feel('happy', L('nika', 'Adijo, Alex!', 'Bye, Alex!')),
      say('Say bye, casually', ['Adijo!', 'Dober večer!', 'Me veseli!'], 'Bye!'),
      pairs('zivjo', 'me_veseli', 'studentka', 'adijo'),
    ],
  }),
  S({
    id: 'story-marta',
    title: 'The neighbour',
    blurb: 'Babica Marta talks a lot. And fast.',
    cast: 'marta',
    after: 'u1l6',
    words: ['dober_dan', 'kako_ste', 'malo', 'pocasi', 'oprostite', 'nasvidenje'],
    beats: [
      L('narrator', 'To je Marta.', 'This is Marta.'),
      feel('happy', L('marta', 'Dober dan!', 'Good day!')),
      say('Greet her politely (use vi!)', ['Dober dan! Kako ste?', 'Živjo! Kako si?', 'Dober dan! Kako si?'], 'Good day! How are you?'),
      feel('neutral', hear('marta', 'Dobro, hvala. In vi?', 'Good, thank you. And you?', ['ti', 'dober'])),
      say('Tell her you are good', ['Dobro, hvala.', 'Ne razumem.', 'Dobro, hvala. In ti?'], 'Good, thanks.'),
      ask('Why do you say "Kako ste?" to Marta?', ['She is older and you just met: vi is polite', 'Because it is evening', 'Because she is a student']),
      feel('talking', L('marta', 'Govorite slovensko?', 'Do you speak Slovenian?')),
      say('Say: yes, a little', ['Ja, malo.', 'Stane en evro.', 'Me veseli!'], 'Yes, a little.'),
      feel('happy', L('marta', 'Bravo!', 'Well done!')),
      tf('Alex speaks a lot of Slovenian.', false, 'Alex says "Ja, malo": yes, a little.'),
      L('narrator', 'Marta govori in govori.', 'Marta talks and talks.'),
      say('She is too fast. Ask her to slow down', ['Počasi, prosim.', 'Lahko noč!', 'Dober tek!'], 'Slowly, please.'),
      feel('sad', L('marta', 'Oprostite!', 'Sorry!')),
      why('Why does Marta say "Oprostite!"?', ['She was talking too fast for Alex', 'She is late for the bus', 'She forgot Alex’s name'], 'Alex asked her to slow down, so she says sorry.'),
      feel('happy', L('marta', 'Nasvidenje!', 'Goodbye!')),
      say('Say goodbye politely', ['Nasvidenje!', 'Živjo, Nika!', 'Kako ti je ime?'], 'Goodbye!'),
      pairs('dober_dan', 'kako_ste', 'pocasi', 'malo'),
    ],
  }),

  // ── Unit 2 ───────────────────────────────────────────────
  S({
    id: 'story-tea',
    title: 'Coffee or tea?',
    blurb: 'Gregor has opinions about your order.',
    cast: 'gregor',
    after: 'u2l3',
    words: ['dobro_jutro', 'izvolite', 'caj', 'kava', 'burek', 'dober_tek'],
    beats: [
      L('narrator', 'To je Gregor.', 'This is Gregor.'),
      L('narrator', 'Gregor ima pekarno.', 'Gregor has a bakery.'),
      feel('happy', L('gregor', 'Dobro jutro!', 'Good morning!')),
      say('Greet Gregor back', ['Dobro jutro!', 'Lahko noč!', 'Dober večer!'], 'Good morning!'),
      feel('neutral', L('gregor', 'Izvolite?', 'What would you like?')),
      say('Order a tea', ['Čaj, prosim.', 'Vodo, prosim.', 'Kruh, prosim.'], 'Tea, please.'),
      feel('talking', missing('gregor', 'Čaj? Kava je dobra!', 'Tea? The coffee is good!', 'Kava', 'Kave', ['Voda'], 'Gregor wants you to try his kava: coffee.')),
      tf('Gregor thinks his coffee is good.', true, '"Kava je dobra!": the coffee is good!'),
      gap('you', 'Eno kavo, prosim.', 'One coffee, please.', 'kavo', ['kava', 'kruh'], 'When you ask for it, kava becomes kavo.'),
      feel('happy', L('gregor', 'Super! Še kaj?', 'Great! Anything else?')),
      say('Order a burek too', ['Burek, prosim.', 'Kje je postaja?', 'Lahko noč!'], 'A burek, please.'),
      feel('happy', L('gregor', 'Izvolite. Dober tek!', 'Here you go. Enjoy your meal!')),
      hear('narrator', 'Burek je dober.', 'The burek is good.', ['dobra', 'kruh']),
      ask('What did Alex get in the end?', ['A coffee and a burek', 'A tea and bread', 'Only a tea']),
      pairs('kava', 'caj', 'izvolite', 'dober_tek'),
    ],
  }),
  S({
    id: 'story-gregor',
    title: 'Breakfast at Gregor’s',
    blurb: 'Order, pay, and enjoy.',
    cast: 'gregor',
    after: 'u2l5',
    words: ['dobro_jutro', 'z_mlekom', 'dva', 'rogljic', 'koliko', 'stane', 's_kartico', 'seveda'],
    beats: [
      L('narrator', 'Alex je v pekarni.', 'Alex is in the bakery.'),
      feel('happy', L('gregor', 'Dobro jutro, Alex!', 'Good morning, Alex!')),
      say('Greet Gregor back', ['Dobro jutro!', 'Dober večer!', 'Lahko noč!'], 'Good morning!'),
      feel('neutral', L('gregor', 'Izvolite?', 'What would you like?')),
      say('Order a coffee with milk', ['Kavo z mlekom, prosim.', 'Kava z mlekom.', 'Mleko, prosim.'], 'Coffee with milk, please.'),
      feel('talking', L('gregor', 'Še kaj?', 'Anything else?')),
      say('Order two croissants', ['Dva rogljiča, prosim.', 'To je vse, hvala.', 'Me veseli!'], 'Two croissants, please.'),
      L('you', 'Koliko stane?', 'How much is it?'),
      feel('neutral', hear('gregor', 'Stane pet evrov.', 'It costs five euros.', ['en', 'evro'])),
      ask('How much is breakfast?', ['Five euros', 'Two euros', 'Ten euros']),
      gap('you', 'Lahko plačam s kartico?', 'Can I pay by card?', 'kartico', ['kartica', 'kavo'], 'After s ("with"), kartica becomes kartico.'),
      feel('happy', chunk('gregor', 'Ja, | *seveda.* | Dober tek!', 'Yes, of course. Enjoy your meal!', 'of course')),
      why('Why does Gregor say "Dober tek!"?', ['Alex is about to eat breakfast', 'Alex is leaving on a trip', 'It is Alex’s birthday'], 'Dober tek is what you say to someone who is about to eat.'),
      say('Thank him and say goodbye', ['Hvala, nasvidenje!', 'Kako si?', 'Še kaj?'], 'Thanks, goodbye!'),
      pairs('rogljic', 'z_mlekom', 's_kartico', 'seveda'),
    ],
  }),

  // ── Unit 3 ───────────────────────────────────────────────
  S({
    id: 'story-luka',
    title: 'The number six bus',
    blurb: 'Get to the university without getting lost.',
    cast: 'luka',
    after: 'u3l3',
    words: ['avtobus', 'vozovnica', 'gre', 'center', 'koliko', 'naravnost', 'levo'],
    beats: [
      L('narrator', 'Alex je na postaji.', 'Alex is at the bus stop.'),
      L('narrator', 'To je avtobus številka šest.', 'This is bus number six.'),
      feel('neutral', L('luka', 'Dober dan!', 'Good day!')),
      say('Greet Luka', ['Dober dan!', 'Lahko noč!', 'Adijo!'], 'Good day!'),
      say('Ask if this bus goes to the centre', ['Ali gre ta avtobus v center?', 'Kje je postaja?', 'Eno vozovnico, prosim.'], 'Does this bus go to the centre?'),
      feel('neutral', L('luka', 'Ja, gre.', 'Yes, it does.')),
      gap('you', 'Eno vozovnico, prosim.', 'One ticket, please.', 'vozovnico', ['vozovnica', 'kavo'], 'The thing you ask for: vozovnica becomes vozovnico.'),
      feel('neutral', L('luka', 'Izvolite.', 'Here you go.')),
      L('you', 'Koliko stane?', 'How much is it?'),
      feel('neutral', hear('luka', 'Stane en evro.', 'It costs one euro.', ['pet', 'evrov'])),
      tf('The ticket costs five euros.', false, '"Stane en evro": one euro.'),
      L('you', 'Kje je univerza?', 'Where is the university?'),
      feel('talking', chunk('luka', 'Naravnost, | potem | *levo.*', 'Straight ahead, then left.', 'left')),
      ask('How do you get to the university?', ['Straight ahead, then left', 'Right, then straight ahead', 'It is right here']),
      say('Thank Luka and say goodbye', ['Hvala, nasvidenje!', 'Na pomoč!', 'Dobro jutro!'], 'Thanks, goodbye!'),
      pairs('avtobus', 'vozovnica', 'naravnost', 'levo'),
    ],
  }),

  // ── Unit 4 ───────────────────────────────────────────────
  S({
    id: 'story-dorm',
    title: 'First night in the dorm',
    blurb: 'Your room, the kitchen and the key.',
    cast: 'nika',
    after: 'u4l1',
    words: ['soba', 'kuhinja', 'kljuc', 'imam', 'stranisce', 'lahko_noc'],
    beats: [
      L('narrator', 'Alex je v študentskem domu.', 'Alex is in the student dorm.'),
      feel('happy', L('nika', 'Živjo! To je moja soba.', 'Hi! This is my room.')),
      tf("It is Alex's room.", false, '"To je moja soba": it is my room, so it is Nika’s.'),
      say('Ask where the kitchen is', ['Kje je kuhinja?', 'Koliko stane?', 'Dober tek!'], 'Where is the kitchen?'),
      feel('talking', missing('nika', 'Kuhinja je tam. Imaš ključ?', 'The kitchen is there. Do you have the key?', 'Kuhinja', 'Kuhinje', ['Soba'], 'Alex asked where the kitchen is: kuhinja.')),
      say('Say yes, you have the key', ['Ja, imam ključ.', 'Ne, hvala.', 'Še kaj?'], 'Yes, I have the key.'),
      say('Ask where the toilet is', ['Kje je stranišče?', 'Kje je pekarna?', 'Kje je Luka?'], 'Where is the toilet?'),
      feel('neutral', L('nika', 'Tukaj, desno.', 'Here, on the right.')),
      ask('Where is the toilet?', ['Here, on the right', 'There, on the left', 'Next to the bakery']),
      feel('happy', hear('nika', 'Super! Lahko noč!', 'Great! Good night!', ['dan', 'dober'])),
      gap('you', 'Lahko noč, Nika!', 'Good night, Nika!', 'noč', ['dan', 'jutro']),
      pairs('soba', 'kuhinja', 'kljuc', 'stranisce'),
    ],
  }),
  S({
    id: 'story-market',
    title: 'Apples from Marta',
    blurb: 'Saturday at the market. Guess who sells apples.',
    cast: 'marta',
    after: 'u4l3',
    words: ['jabolko', 'dve', 'koliko', 'poceni', 'drago'],
    beats: [
      chunk('narrator', '*Danes* | je | sobota.', 'Today is Saturday.', 'today'),
      L('narrator', 'Alex je na tržnici.', 'Alex is at the market.'),
      feel('happy', hear('marta', 'Dober dan! Kako ste?', 'Good day! How are you?', ['si', 'dobro'])),
      say('Answer politely and ask her back', ['Dobro, hvala. In vi?', 'Dobro, hvala. In ti?', 'Me veseli!'], 'Good, thank you. And you?'),
      feel('neutral', L('marta', 'Dobro, hvala.', 'Good, thank you.')),
      L('narrator', 'Marta ima jabolka.', 'Marta has apples.'),
      feel('talking', L('marta', 'Izvolite?', 'What would you like?')),
      say('Ask for two apples', ['Dve jabolki, prosim.', 'Eno jabolko, prosim.', 'Imate banane?'], 'Two apples, please.'),
      ask('Why "dve jabolki" and not "dva"?', ['Jabolko is not masculine, so "two" is dve', 'Because apples are cheap', 'It is the past tense']),
      L('you', 'Koliko stane?', 'How much is it?'),
      feel('neutral', L('marta', 'Stane en evro.', 'It costs one euro.')),
      gap('you', 'To je poceni.', 'That is cheap.', 'poceni', ['drago', 'tam'], 'Two apples for one euro is poceni: cheap.'),
      why('Why is Alex happy with the price?', ['Two apples for one euro is cheap', 'Marta gives the apples for free', 'Alex sells apples too'], 'One euro for two apples: poceni!'),
      feel('happy', L('marta', 'Hvala! Nasvidenje!', 'Thank you! Goodbye!')),
      ask('What did Alex buy?', ['Two apples', 'Cheese', 'Two bananas']),
      pairs('jabolko', 'poceni', 'drago', 'dve'),
    ],
  }),
  S({
    id: 'story-faculty',
    title: 'Lost at the faculty',
    blurb: 'The library, a professor, and a question.',
    cast: 'nika',
    after: 'u4l4',
    words: ['knjiznica', 'vprasanje', 'profesor', 'govorite', 'naravnost', 'desno'],
    beats: [
      L('narrator', 'Alex je na univerzi.', 'Alex is at the university.'),
      feel('happy', L('nika', 'Živjo, Alex! Kako si?', 'Hi, Alex! How are you?')),
      say('Answer, and ask where the library is', ['Dobro, hvala. Kje je knjižnica?', 'Dobro, hvala. Kje je lekarna?', 'Dober tek!'], 'Good, thanks. Where is the library?'),
      feel('talking', chunk('nika', 'Knjižnica je tam. | Naravnost, | potem | *desno.*', 'The library is there. Straight ahead, then right.', 'right')),
      ask('Where is the library?', ['Straight ahead, then right', 'Straight ahead, then left', 'Next to the bus stop']),
      feel('talking', hear('nika', 'Profesor je tukaj!', 'The professor is here!', ['tam', 'študent'])),
      say('Tell Nika you have a question', ['Imam vprašanje.', 'Imam ključ.', 'Imate banane?'], 'I have a question.'),
      say('Ask the professor if he speaks English (use vi!)', ['Govorite angleško?', 'Govoriš angleško?', 'Kako ti je ime?'], 'Do you speak English?'),
      L('narrator', 'Profesor govori angleško.', 'The professor speaks English.'),
      tf('The professor speaks English.', true, '"Profesor govori angleško": he does.'),
      ask('Why "govorite" and not "govoriš" with the professor?', ['Govorite is the polite vi form', 'Govorite is the past tense', 'Govoriš is only for questions']),
      feel('happy', L('nika', 'Super! Gremo na kavo?', 'Great! Shall we go for a coffee?')),
      say('Say yes, of course', ['Ja, seveda!', 'Stane pet evrov.', 'Lahko noč!'], 'Yes, of course!'),
      pairs('knjiznica', 'vprasanje', 'profesor', 'desno'),
    ],
  }),
  S({
    id: 'story-weekend',
    title: 'Plans for Pohorje',
    blurb: 'Coffee on Friday. A plan for Saturday.',
    cast: 'luka',
    after: 'u4l6',
    words: ['na_kavo', 'prijatelj', 'jutri', 'lepo', 'lep_vikend'],
    beats: [
      L('narrator', 'Danes je petek.', 'Today is Friday.'),
      feel('happy', L('nika', 'Živjo! Gremo na kavo?', 'Hi! Shall we go for a coffee?')),
      say('Say yes', ['Ja, seveda!', 'Ne razumem.', 'Me veseli!'], 'Yes, of course!'),
      L('narrator', 'Nika in Alex sta v kavarni.', 'Nika and Alex are in a café.'),
      ask('"Nika in Alex STA v kavarni." Why "sta"?', ['There are exactly two of them: Slovenian has a form for two', 'It is the past tense', 'It is the polite form']),
      feel('happy', L('luka', 'Živjo, Nika!', 'Hi, Nika!')),
      feel('happy', hear('nika', 'Luka je moj prijatelj.', 'Luka is my friend.', ['moja', 'prijateljica'])),
      say('Tell Luka it is nice to meet him', ['Me veseli!', 'Lahko noč!', 'Na pomoč!'], 'Nice to meet you!'),
      feel('talking', chunk('luka', '*Jutri* | gremo | na Pohorje.', 'Tomorrow we are going to Pohorje.', 'tomorrow')),
      ask('What is the plan for tomorrow?', ['Going up Pohorje', 'Going to Ljubljana', 'Studying in the library']),
      feel('happy', gap('nika', 'Danes je lepo.', 'It is nice today.', 'lepo', ['drago', 'levo'])),
      feel('happy', L('luka', 'Lep vikend!', 'Have a nice weekend!')),
      why('Why does Luka say "Lep vikend!"?', ['It is Friday and the weekend is starting', 'It is his birthday', 'He is going to bed'], 'Danes je petek: today is Friday.'),
      say('Wish them a nice weekend too', ['Lep vikend!', 'Dobro jutro!', 'Dober tek!'], 'Have a nice weekend!'),
      pairs('na_kavo', 'jutri', 'prijatelj', 'lep_vikend'),
    ],
  }),
];

export const STORIES: Story[] = [...BASE, ...A1_STORIES, ...A2_STORIES];

export const STORY_BY_ID: Record<string, Story> = Object.fromEntries(STORIES.map((s) => [s.id, s]));

/** Every Slovenian line a story can show (for audio rendering and REVIEW.md). */
export function storyLines(s: Story): { who: Speaker; sl: string; en: string }[] {
  const out: { who: Speaker; sl: string; en: string }[] = [];
  for (const b of s.beats) {
    if (b.t === 'line' || b.t === 'gap' || b.t === 'chunk' || b.t === 'missing' || b.t === 'hear') out.push({ who: b.who, sl: b.sl, en: b.en });
    if (b.t === 'say') out.push({ who: 'you', sl: b.options[0], en: b.en });
  }
  return out;
}
