import type { Tip } from './types.ts';
import { A1_TIPS } from './a1/index.ts';
import { A2_TIPS } from './a2/index.ts';

/**
 * Guidebook pages (Duolingo-style "tips"). Lesson tips appear once before their lesson and always in the
 * unit guidebook; `unit.guide` adds pages that aren't tied to a lesson. Text marks: **highlight**, {sl|en}.
 * Every Slovenian example is listed in REVIEW.md (verified: false).
 */
const T = (t: Omit<Tip, 'verified'>): Tip => ({ ...t, verified: false });

const TIPS_U1_U4: Tip[] = [
  // ── Unit 1 ───────────────────────────────────────────────
  T({
    id: 'sounds',
    title: 'Five letters to know',
    body: ['Slovenian is read almost exactly as it is written.', 'These five look different from English. Tap an example to hear it.'],
    table: {
      head: ['Letter', 'Sounds like', 'Example'],
      rows: [
        ['**č**', 'ch in church', 'čaj (tea)'],
        ['**š**', 'sh in shop', 'še (still, more)'],
        ['**ž**', 's in pleasure', 'živjo (hi)'],
        ['**c**', 'ts in cats', 'center'],
        ['**j**', 'y in yes', 'ja (yes)'],
      ],
    },
    examples: [
      { sl: 'čaj', en: 'tea' },
      { sl: 'živjo', en: 'hi' },
      { sl: 'center', en: 'city centre' },
    ],
    callout: 'One more habit: **v** and **l** at the end of a word usually sound like a w: nov, bil.',
  }),
  T({
    id: 'greetings',
    title: 'Hello, any time of day',
    body: ['Slovenians greet by the clock. **Dober dan** works all day and is always polite.', 'With friends and other students, a quick **živjo** is perfect. It even works as "bye".'],
    table: {
      head: ['When', 'Say'],
      rows: [
        ['morning', '**Dobro jutro!**'],
        ['day (always safe)', '**Dober dan!**'],
        ['evening', '**Dober večer!**'],
        ['going to bed', '**Lahko noč!**'],
        ['friends, any time', '**Živjo!**'],
      ],
    },
    examples: [
      { sl: 'Dobro jutro!', en: 'Good morning!' },
      { sl: 'Dober dan!', en: 'Good day!', note: 'safe everywhere' },
      { sl: 'Dober večer!', en: 'Good evening!' },
    ],
  }),
  T({
    id: 'ti-vi',
    title: 'Ti or vi?',
    body: [
      'Slovenian has two words for "you". Use **ti** with friends, other students, family and kids.',
      'Use **vi** with people you don\'t know, shop staff, older people (like Babica Marta) and your professors. The verb changes too.',
    ],
    table: {
      head: ['', 'ti (friendly)', 'vi (polite)'],
      rows: [
        ['How are you?', 'Kako **si**?', 'Kako **ste**?'],
        ['Where are you from?', 'Od kod **si**?', 'Od kod **ste**?'],
        ['Do you speak English?', 'Govori**š** angleško?', 'Govori**te** angleško?'],
      ],
    },
    examples: [
      { sl: 'Kako si?', en: 'How are you?', note: 'to Nika' },
      { sl: 'Kako ste?', en: 'How are you?', note: 'to Marta' },
    ],
    callout: 'Not sure which one? Use vi. Nobody minds being treated politely, and people will tell you when you can switch to ti.',
  }),
  T({
    id: 'no-articles',
    title: 'No "a", no "the"',
    body: ['Good news: Slovenian has no articles. One word does the job of "coffee", "a coffee" and "the coffee".', 'And "I" is usually left out, because the verb already says who it is: **Sem** študent means "I am a student".'],
    examples: [
      { sl: 'kava', en: 'coffee · a coffee · the coffee' },
      { sl: 'Sem študent.', en: 'I am a student.' },
    ],
  }),
  T({
    id: 'biti',
    title: 'I am, you are: biti',
    body: [
      '**Biti** means "to be". You already know **sem** (I am) and **je** (is).',
      'Slovenian has three numbers: one person, **two people** (the dual) and more. That\'s why there are three columns.',
    ],
    table: {
      head: ['', 'one', 'two', 'more'],
      rows: [
        ['I / we', 'sem', 'sva', 'smo'],
        ['you', 'si', 'sta', 'ste'],
        ['he, she, it / they', 'je', 'sta', 'so'],
      ],
    },
    examples: [
      { sl: 'Sem študent.', en: 'I am a student.' },
      { sl: 'Nika je študentka.', en: 'Nika is a student.' },
    ],
    callout: 'Ste is also the polite "you are" for one person: Kako ste? works for Babica Marta and for a whole group.',
  }),
  T({
    id: 'info-hello',
    kind: 'info',
    title: 'Hello and goodbye, the local way',
    body: [
      'When you walk into a small shop, a bakery or a doctor\'s waiting room, people say **Dober dan**. When you leave: **Nasvidenje**.',
      'Among students, **živjo** is hello and goodbye. **Adijo** is a relaxed "bye".',
      'Meeting someone for the first time? A handshake and your name is all you need: **Me veseli!**',
    ],
    examples: [],
  }),

  // ── Unit 2 ───────────────────────────────────────────────
  T({
    id: 'gender',
    title: 'Words have a gender',
    body: ['Every noun is masculine, feminine or neuter. The ending usually tells you which.', 'Words that describe a noun take a matching ending.'],
    table: {
      head: ['Gender', 'Ends in', 'Example', 'good'],
      rows: [
        ['masculine', 'a consonant', 'burek, kruh', 'dobe**r**'],
        ['feminine', '-a', 'kav**a**, vod**a**', 'dobr**a**'],
        ['neuter', '-o / -e', 'mlek**o**', 'dobr**o**'],
      ],
    },
    examples: [
      { sl: 'Burek je dober.', en: 'The burek is good.', note: 'masculine' },
      { sl: 'Kava je dobra.', en: 'The coffee is good.', note: 'feminine' },
      { sl: 'Mleko je dobro.', en: 'The milk is good.', note: 'neuter' },
    ],
  }),
  T({
    id: 'numbers',
    title: 'Counting to ten',
    body: ['When you count, "one" is **ena**. In front of a noun it matches the gender: **en** rogljič, **ena** kava, **eno** mleko.', 'Two works the same way: **dva** for masculine words, **dve** for feminine and neuter ones.'],
    table: {
      head: ['', '', '', ''],
      rows: [
        ['1 ena', '2 dva', '3 tri', '4 štiri'],
        ['5 pet', '6 šest', '7 sedem', '8 osem'],
        ['9 devet', '10 deset', '', ''],
      ],
    },
    examples: [
      { sl: 'en rogljič', en: 'one croissant', note: 'masculine' },
      { sl: 'ena kava', en: 'one coffee', note: 'feminine' },
      { sl: 'eno jabolko', en: 'one apple', note: 'neuter' },
    ],
  }),
  T({
    id: 'ordering',
    title: 'Ordering changes the ending',
    body: [
      'When you ask for something feminine, its **-a** turns into **-o**: kava → kav**o**.',
      'Masculine and neuter things don\'t change here. This is your first case, the accusative. No tables to learn yet: just say the order the way you heard it.',
    ],
    table: {
      head: ['It is...', 'I\'d like...'],
      rows: [
        ['kav**a**', 'Eno kav**o**, prosim.'],
        ['vod**a**', 'Vod**o**, prosim.'],
        ['rogljič', 'En rogljič, prosim.'],
        ['mleko', 'Mleko, prosim.'],
      ],
    },
    examples: [
      { sl: 'Eno kavo, prosim.', en: 'One coffee, please.', note: 'kava → kavo' },
      { sl: 'En rogljič, prosim.', en: 'One croissant, please.', note: 'no change' },
    ],
  }),
  T({
    id: 'dual',
    title: 'One, two... and the dual!',
    body: ['Slovenian has a special form for exactly two things: the dual. Very few languages still have it.', 'The ending changes again from three, and once more from five.'],
    table: {
      head: ['How many', 'euro (m)', 'apple (n)', 'coffee (f)'],
      rows: [
        ['1', 'en evr**o**', 'eno jabolk**o**', 'ena kav**a**'],
        ['2', 'dva evr**a**', 'dve jabolk**i**', 'dve kav**i**'],
        ['3, 4', 'trije evr**i**', 'tri jabolk**a**', 'tri kav**e**'],
        ['5 and up', 'pet evr**ov**', 'pet jabol**k**', 'pet kav'],
      ],
    },
    examples: [
      { sl: 'Stane en evro.', en: 'It costs one euro.' },
      { sl: 'Stane dva evra.', en: 'It costs two euros.', note: 'dual' },
      { sl: 'Stane pet evrov.', en: 'It costs five euros.' },
    ],
    callout: 'Prices are the easy way in: you will hear "dva evra" and "pet evrov" at every till. After stane, 3 and 4 are **tri evre** and **štiri evre**.',
  }),
  T({
    id: 'info-pekarna',
    kind: 'info',
    title: 'At the pekarna',
    body: [
      'A **pekarna** is a bakery, and in Slovenia it\'s also a quick breakfast stop. **Burek**, a flaky pastry with cheese or meat, is a classic at any hour.',
      'Before people start eating they say **Dober tek!** (enjoy your meal). You\'ll hear it from waiters, friends and Gregor.',
      'Tipping isn\'t expected the way it is in some countries. In a café, rounding up the bill is a friendly gesture.',
    ],
    examples: [],
  }),

  // ── Unit 3 ───────────────────────────────────────────────
  T({
    id: 'kje',
    title: 'Where is it? Kje je...?',
    body: ['To ask where anything is, say **Kje je** plus the place.', 'The answer is often just a word and a pointing hand.'],
    table: {
      head: ['Word', 'Meaning'],
      rows: [
        ['**tukaj**', 'here'],
        ['**tam**', 'there'],
        ['**levo**', 'left'],
        ['**desno**', 'right'],
        ['**naravnost**', 'straight ahead'],
        ['**potem**', 'then'],
      ],
    },
    examples: [
      { sl: 'Kje je postaja?', en: 'Where is the stop?' },
      { sl: 'Postaja je tukaj.', en: 'The stop is here.' },
      { sl: 'Naravnost, potem levo.', en: 'Straight ahead, then left.' },
    ],
  }),
  T({
    id: 'kje-kam',
    title: 'In Maribor, to Maribor',
    body: [
      'Places change their ending after **v** (in, into) and **na** (on, at). Which word a place takes is a habit to learn with it: **v** center, **v** Maribor, but **na** univerzo, **na** postajo.',
      'Being somewhere and going somewhere use different endings. For now, learn them as fixed chunks.',
    ],
    table: {
      head: ['Kje? (where)', 'Kam? (where to)'],
      rows: [
        ['v Maribor**u**', 'v Maribor'],
        ['v centr**u**', 'v center'],
        ['na univerz**i**', 'na univerz**o**'],
        ['na postaj**i**', 'na postaj**o**'],
      ],
    },
    examples: [
      { sl: 'Živim v Mariboru.', en: 'I live in Maribor.' },
      { sl: 'Ali gre ta avtobus v center?', en: 'Does this bus go to the centre?' },
    ],
  }),
  T({
    id: 'info-bus',
    kind: 'info',
    title: 'Getting around Maribor',
    body: [
      'City buses in Maribor are run by **Marprom**. Timetables are posted at every stop, and the bus number is on the front.',
      'The centre, the Drava river and the old town of Lent are close together, so you can walk to many places.',
      'Lost? Ask **Oprostite, kje je...?** and add the place. People are used to students asking the way.',
    ],
    examples: [],
  }),

  // ── Unit 4 ───────────────────────────────────────────────
  T({
    id: 'imam',
    title: 'I have: imam',
    body: [
      '**Imam** means "I have". It is one of the most useful words you\'ll learn: Imam ključ, imam vprašanje.',
      'To ask a shop or an office "Do you have...?", use the polite form **imate**.',
    ],
    table: {
      head: ['', 'have', 'example'],
      rows: [
        ['I', 'ima**m**', 'Imam ključ.'],
        ['you (friend)', 'ima**š**', 'Imaš ključ?'],
        ['you (polite)', 'ima**te**', 'Imate banane?'],
        ['he, she', 'ima', 'Marta ima jabolka.'],
      ],
    },
    examples: [
      { sl: 'Imam ključ.', en: 'I have the key.' },
      { sl: 'Imate banane?', en: 'Do you have bananas?' },
    ],
  }),
  T({
    id: 'emergency',
    title: 'Just in case',
    body: ['**112** is the emergency number in Slovenia (and the whole EU) for an ambulance or the fire brigade. The police are **113**.', 'Pharmacies (**lekarna**) have a green cross. The pharmacist can help with small problems.'],
    examples: [
      { sl: 'Na pomoč!', en: 'Help!' },
      { sl: 'Pokličite 112!', en: 'Call 112!', note: 'polite "call"' },
      { sl: 'Slabo mi je.', en: 'I feel sick.' },
    ],
  }),
  T({
    id: 'info-maribor',
    kind: 'info',
    title: 'Your new home',
    body: [
      'Maribor is Slovenia\'s second biggest city, on the **Drava** river, with the green slopes of **Pohorje** right behind it.',
      'The old town by the river is called **Lent**. It is home to the **Stara trta**, a vine more than 400 years old, said to be the oldest in the world.',
      'The **University of Maribor** has faculties all over the city. Your faculty\'s international office is the place to ask about documents, student cards and housing.',
    ],
    examples: [],
  }),
];

export const TIPS: Tip[] = [...TIPS_U1_U4, ...A1_TIPS, ...A2_TIPS];

export const TIP_BY_ID: Record<string, Tip> = Object.fromEntries(TIPS.map((t) => [t.id, t]));
