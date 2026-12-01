import type { Gender } from './types.ts';

/**
 * Sentence patterns for the "Sentence builder" practice: a frame with slots, filled from words the learner
 * already knows. Every slot form is written out by hand (no automatic inflection), so each sentence the drill
 * can make is predictable and listed in REVIEW.md. verified: false until a native speaker has checked them.
 *
 * Frame marks: {0}, {1} = slots; {adj} = "good" agreeing with the gender of slot 0 (dober / dobra / dobro).
 */

export interface Filler {
  /** the form that goes into this slot, exactly as written in the sentence (kavo, v knjižnico) */
  sl: string;
  /** English for this slot, with its article when the frame needs one ("a coffee", "the stop") */
  en: string;
  /** word ids the learner must know for this filler to be used (and that get SRS practice) */
  needs: string[];
  /** dictionary form of the word that changes in this slot (kava for kavo): the near-form decoys in "fill in the blank" */
  nom?: string;
  g?: Gender;
  /** the woman's form, when the slot talks about "I" in the past (gledala film for gledal film); also accepted */
  alt?: string;
}

export interface Pattern {
  id: string;
  /** short English name of the pattern, shown on the example card */
  title: string;
  /** the lesson that teaches the frame words; the pattern unlocks once it is finished */
  after: string;
  /** word ids of the frame itself (SRS practice) */
  frameWords: string[];
  sl: string;
  /** also right: a woman's "rada imam" etc. */
  slAlts?: string[];
  en: string;
  slots: Filler[][];
  /** what the example card says about the frame */
  note: string;
  /** the open "your turn" task, in English */
  yourTurn: string;
  verified: boolean;
}

// ── fillers, grouped by the form a slot needs ─────────────────────────────
const f = (sl: string, en: string, needs: string[], nom?: string, g?: Gender): Filler => ({ sl, en, needs, nom, g });

/** accusative, "I'd like / I have / I like …" (feminine -a → -o; masculine things and neuter stay the same) */
const ORDER: Filler[] = [
  f('kavo', 'a coffee', ['kava'], 'kava', 'f'),
  f('čaj', 'a tea', ['caj']),
  f('vodo', 'water', ['voda'], 'voda', 'f'),
  f('rogljič', 'a croissant', ['rogljic']),
  f('burek', 'a burek', ['burek']),
  f('kruh', 'bread', ['kruh']),
  f('mleko', 'milk', ['mleko']),
  f('sladoled', 'an ice cream', ['sladoled']),
  f('pico', 'a pizza', ['pica'], 'pica', 'f'),
  f('pivo', 'a beer', ['pivo']),
  f('kozarec vode', 'a glass of water', ['kozarec_vode']),
];

/** accusative for "Rad imam …" (I like …): no articles in the English */
const LIKE: Filler[] = [
  f('kavo', 'coffee', ['kava'], 'kava', 'f'),
  f('čaj', 'tea', ['caj']),
  f('pico', 'pizza', ['pica'], 'pica', 'f'),
  f('sladoled', 'ice cream', ['sladoled']),
  f('čokolado', 'chocolate', ['cokolada'], 'čokolada', 'f'),
  f('glasbo', 'music', ['glasba'], 'glasba', 'f'),
  f('burek', 'burek', ['burek']),
  f('pivo', 'beer', ['pivo']),
  f('vino', 'wine', ['vino']),
  f('sir', 'cheese', ['sir']),
];

/** accusative for "Imam …" (I have …) */
const HAVE: Filler[] = [
  f('ključ', 'a key', ['kljuc']),
  f('vprašanje', 'a question', ['vprasanje']),
  f('vozovnico', 'a ticket', ['vozovnica'], 'vozovnica', 'f'),
  f('jabolko', 'an apple', ['jabolko']),
  f('banano', 'a banana', ['banana'], 'banana', 'f'),
  f('izpit', 'an exam', ['izpit']),
  f('kruh', 'bread', ['kruh']),
];

/** accusative for "Imate …?" (Do you have …?) at a shop or café */
const SHOP: Filler[] = [
  f('kruh', 'bread', ['kruh']),
  f('mleko', 'milk', ['mleko']),
  f('sir', 'cheese', ['sir']),
  f('kavo', 'coffee', ['kava'], 'kava', 'f'),
  f('vodo', 'water', ['voda'], 'voda', 'f'),
  f('pico', 'pizza', ['pica'], 'pica', 'f'),
  f('sladoled', 'ice cream', ['sladoled']),
  f('čokolado', 'chocolate', ['cokolada'], 'čokolada', 'f'),
];

/** nominative with gender, "The … is good." / "How much is the …?" */
const THING: Filler[] = [
  f('kruh', 'the bread', ['kruh'], undefined, 'm'),
  f('burek', 'the burek', ['burek'], undefined, 'm'),
  f('čaj', 'the tea', ['caj'], undefined, 'm'),
  f('rogljič', 'the croissant', ['rogljic'], undefined, 'm'),
  f('sir', 'the cheese', ['sir'], undefined, 'm'),
  f('sladoled', 'the ice cream', ['sladoled'], undefined, 'm'),
  f('kava', 'the coffee', ['kava'], undefined, 'f'),
  f('pica', 'the pizza', ['pica'], undefined, 'f'),
  f('čokolada', 'the chocolate', ['cokolada'], undefined, 'f'),
  f('mleko', 'the milk', ['mleko'], undefined, 'n'),
  f('pivo', 'the beer', ['pivo'], undefined, 'n'),
  f('vino', 'the wine', ['vino'], undefined, 'n'),
];
const PRICED: Filler[] = [
  ...THING.filter((x) => x.sl !== 'mleko'),
  f('vozovnica', 'a ticket', ['vozovnica'], undefined, 'f'),
  f('majica', 'the T-shirt', ['majica'], undefined, 'f'),
  f('jakna', 'the jacket', ['jakna'], undefined, 'f'),
  f('pulover', 'the sweater', ['pulover'], undefined, 'm'),
  f('kapa', 'the hat', ['kapa'], undefined, 'f'),
];

/** nominative places, "Where is the …?" */
const PLACE: Filler[] = [
  f('postaja', 'the stop', ['postaja']),
  f('univerza', 'the university', ['univerza']),
  f('lekarna', 'the pharmacy', ['lekarna']),
  f('knjižnica', 'the library', ['knjiznica']),
  f('kuhinja', 'the kitchen', ['kuhinja']),
  f('stranišče', 'the toilet', ['stranisce']),
  f('pekarna', 'the bakery', ['pekarna']),
  f('kino', 'the cinema', ['kino']),
];

/** where you're going: v / na + accusative (direction), or domov */
const GOING: Filler[] = [
  f('v kino', 'to the cinema', ['v', 'kino']),
  f('v center', 'to the city centre', ['v', 'center']),
  f('v knjižnico', 'to the library', ['v', 'knjiznica'], 'knjižnica', 'f'),
  f('v lekarno', 'to the pharmacy', ['v', 'lekarna'], 'lekarna', 'f'),
  f('v pekarno', 'to the bakery', ['v', 'pekarna'], 'pekarna', 'f'),
  f('na univerzo', 'to the university', ['univerza'], 'univerza', 'f'),
  f('na postajo', 'to the stop', ['postaja'], 'postaja', 'f'),
  f('na kavo', 'for a coffee', ['na_kavo']),
  f('na koncert', 'to a concert', ['koncert']),
  f('na izlet', 'on a trip', ['izlet']),
  f('na sprehod', 'for a walk', ['sprehod']),
  f('domov', 'home', ['domov']),
];

/** genitive after ne / nimam ("the not ending"): kava → kave, kruh → kruha, mleko → mleka */
const NOT_HAVE: Filler[] = [
  f('kruha', 'any bread', ['kruh'], 'kruh', 'm'),
  f('mleka', 'any milk', ['mleko'], 'mleko', 'n'),
  f('kave', 'any coffee', ['kava'], 'kava', 'f'),
  f('vode', 'any water', ['voda'], 'voda', 'f'),
  f('sira', 'any cheese', ['sir'], 'sir', 'm'),
  f('ključa', 'a key', ['kljuc'], 'ključ', 'm'),
  f('vozovnice', 'a ticket', ['vozovnica'], 'vozovnica', 'f'),
  f('brata', 'a brother', ['brat'], 'brat', 'm'),
  f('sestre', 'a sister', ['sestra'], 'sestra', 'f'),
];

/** what you did: the l-form, a man's and a woman's (alt) */
const w = (sl: string, alt: string, en: string, needs: string[]): Filler => ({ sl, alt, en, needs });
const DID: Filler[] = [
  w('bil doma', 'bila doma', 'was at home', ['sem_bil', 'doma']),
  w('bil na univerzi', 'bila na univerzi', 'was at the university', ['sem_bil', 'univerza']),
  w('gledal film', 'gledala film', 'watched a film', ['gledal', 'film']),
  w('poslušal glasbo', 'poslušala glasbo', 'listened to music', ['poslusal', 'glasba']),
  w('delal v knjižnici', 'delala v knjižnici', 'worked in the library', ['delal', 'knjiznica']),
  w('šel v kino', 'šla v kino', 'went to the cinema', ['sem_sel', 'kino']),
  w('šel na sprehod', 'šla na sprehod', 'went for a walk', ['sem_sel', 'sprehod']),
  w('šel na kavo', 'šla na kavo', 'went for a coffee', ['sem_sel', 'na_kavo']),
  w('jedel pico', 'jedla pico', 'ate a pizza', ['jedel', 'pica']),
  w('pil kavo', 'pila kavo', 'drank coffee', ['pil', 'kava']),
  w('kupil kruh', 'kupila kruh', 'bought bread', ['kupil', 'kruh']),
];

const WHEN: Filler[] = [
  f('Danes', 'Today', ['danes']),
  f('Jutri', 'Tomorrow', ['jutri']),
  f('Zvečer', 'In the evening', ['zvecer']),
];

const P = (p: Omit<Pattern, 'verified'>): Pattern => ({ ...p, verified: false });

export const PATTERNS: Pattern[] = [
  P({
    id: 'good',
    title: 'The … is good',
    after: 'u2l3',
    frameWords: ['dobro'],
    sl: '{0} je {adj}.',
    en: '{0} is good.',
    slots: [THING],
    note: '"Good" matches the word: kruh je dober (masculine), kava je dobra (feminine), mleko je dobro (neuter).',
    yourTurn: 'Say that something you like to eat or drink is good.',
  }),
  P({
    id: 'two-things',
    title: '… and …, please',
    after: 'u2l4',
    frameWords: ['in', 'prosim'],
    sl: '{0} in {1}, prosim.',
    en: '{0} and {1}, please.',
    slots: [ORDER, ORDER],
    note: 'Order two things at once with in (and). Feminine words take their ordering ending: kava → kavo.',
    yourTurn: 'Order any two things at the café.',
  }),
  P({
    id: 'price',
    title: 'How much is …?',
    after: 'u2l5',
    frameWords: ['koliko', 'stane'],
    sl: 'Koliko stane {0}?',
    en: 'How much is {0}?',
    slots: [PRICED],
    note: 'Koliko stane + the thing, as it is in the dictionary: Koliko stane kava?',
    yourTurn: 'Ask the price of something you want to buy.',
  }),
  P({
    id: 'where',
    title: 'Where is …?',
    after: 'u3l1',
    frameWords: ['kje', 'je'],
    sl: 'Kje je {0}?',
    en: 'Where is {0}?',
    slots: [PLACE],
    note: 'Kje je + the place: Kje je postaja? Works for anything you are looking for.',
    yourTurn: 'Ask where a place in Maribor is.',
  }),
  P({
    id: 'have',
    title: 'I have …',
    after: 'u4l1',
    frameWords: ['imam'],
    sl: 'Imam {0}.',
    en: 'I have {0}.',
    slots: [HAVE],
    note: 'Imam + the thing, with the same ending as when you order: vozovnica → Imam vozovnico.',
    yourTurn: 'Say something you have with you today.',
  }),
  P({
    id: 'do-you-have',
    title: 'Do you have …?',
    after: 'u4l3',
    frameWords: ['imate'],
    sl: 'Imate {0}?',
    en: 'Do you have {0}?',
    slots: [SHOP],
    note: 'Polite, for shops and cafés: Imate kruh? Feminine words change: Imate kavo?',
    yourTurn: 'Ask a shop assistant if they have something.',
  }),
  P({
    id: 'like',
    title: 'I like … and …',
    after: 'u6l1',
    frameWords: ['rad_imam', 'in'],
    sl: 'Rad imam {0} in {1}.',
    slAlts: ['Rada imam {0} in {1}.'],
    en: 'I like {0} and {1}.',
    slots: [LIKE, LIKE],
    note: 'A man says rad imam, a woman says rada imam. The things you like take the ordering ending: pica → pico.',
    yourTurn: 'Tell Nika two things you like.',
  }),
  P({
    id: 'want',
    title: "I'd like …, please",
    after: 'u6l3',
    frameWords: ['zelim', 'prosim'],
    sl: 'Želim {0}, prosim.',
    en: "I'd like {0}, please.",
    slots: [ORDER],
    note: 'Želim + what you want, then prosim. Polite and simple for any order.',
    yourTurn: 'Order something you would really have right now.',
  }),
  P({
    id: 'going',
    title: 'Today I am going …',
    after: 'u10l1',
    frameWords: ['grem'],
    sl: '{0} grem {1}.',
    en: "{0} I'm going {1}.",
    slots: [WHEN, GOING],
    note: 'When comes first, then grem, then where: Danes grem v kino. After v and na, feminine places end in -o: v knjižnico, na univerzo.',
    yourTurn: 'Say when you are going somewhere, and where.',
  }),
  P({
    id: 'not-have',
    title: "I don't have …",
    after: 'u12l3',
    frameWords: ['nimam'],
    sl: 'Nimam {0}.',
    en: "I don't have {0}.",
    slots: [NOT_HAVE],
    note: 'Nimam (I don\'t have) takes the "not" ending: kava → nimam kave, kruh → nimam kruha, mleko → nimam mleka.',
    yourTurn: 'Say something you have run out of.',
  }),
  P({
    id: 'yesterday',
    title: 'Yesterday I …',
    after: 'u13l3',
    frameWords: ['vceraj', 'sem_bil'],
    sl: 'Včeraj sem {0}.',
    en: 'Yesterday I {0}.',
    slots: [DID],
    note: 'Včeraj sem + what you did. A man says gledal, šel, bil; a woman says gledala, šla, bila. Both are always right here.',
    yourTurn: 'Tell Nika one thing you really did yesterday.',
  }),
];
// Keep PATTERNS in course order (by `after`): the Sentence builder offers the newest unpractised pattern first.

export const PATTERN_BY_ID: Record<string, Pattern> = Object.fromEntries(PATTERNS.map((p) => [p.id, p]));

/** "good" agreeing with the gender of the first slot */
export const GOOD: Record<Gender, string> = { m: 'dober', f: 'dobra', n: 'dobro' };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The pattern filled in: Slovenian (primary + accepted alternatives) and English. */
export function fill(p: Pattern, picks: Filler[]): { sl: string; slAlts: string[]; en: string } {
  const put = (frame: string, side: 'sl' | 'en', woman = false) =>
    cap(frame.replace(/\{(\d)\}/g, (_, i) => (woman && side === 'sl' ? picks[+i].alt ?? picks[+i].sl : picks[+i][side])).replace('{adj}', picks[0].g ? GOOD[picks[0].g] : 'dobro'));
  const frames = [p.sl, ...(p.slAlts ?? [])];
  const woman = picks.some((x) => x.alt) ? frames.map((f) => put(f, 'sl', true)) : [];
  const sl = put(p.sl, 'sl');
  const slAlts = [...frames.slice(1).map((f) => put(f, 'sl')), ...woman].filter((x, i, all) => x !== sl && all.indexOf(x) === i);
  return { sl, slAlts, en: put(p.en, 'en') };
}

/** Every sentence the pattern can make from these fillers (no filler twice: "kavo in kavo" is not an order). */
export function expansions(p: Pattern, slots: Filler[][] = p.slots): Filler[][] {
  let out: Filler[][] = [[]];
  for (const slot of slots) out = out.flatMap((pre) => slot.filter((x) => !pre.some((y) => y.sl === x.sl)).map((x) => [...pre, x]));
  return out;
}
