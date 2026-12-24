// Unit 13: What I did yesterday. Past tense: sem + the l-form (bil / bila), šel / šla, jedel / jedla. Start of Section 2 (A2).
// Every "I / you" sentence is accepted in both genders (bil / bila); the primary form alternates between lessons.
import type { Unit } from '../types.ts';
import { W, S, T, teach, tiles, typeS, match, listenS, choose, talk, lesson, story, line, say, gap, pairs, tf, why, hear, feel, fill } from '../kit.ts';

export const words = [
  // lesson 1: was / were
  W({ id: 'vceraj', sl: 'včeraj', en: 'yesterday', pos: 'adv' }),
  W({ id: 'sem_bil', sl: 'sem bil', en: 'I was', slAlts: ['sem bila', 'bil sem', 'bila sem'], pos: 'phrase', notes: 'A man says bil, a woman says bila. Sem takes second place: Včeraj sem bil doma. / Bil sem doma.' }),
  W({ id: 'si_bil', sl: 'si bil', en: 'you were', slAlts: ['si bila'], pos: 'phrase', notes: 'Informal (ti). To a woman: si bila. Kje si bil? = Where were you?' }),
  W({ id: 'je_bilo', sl: 'je bilo', en: 'it was', slAlts: ['bilo je'], pos: 'phrase', notes: 'For "it was" (weather, how something went): Bilo je lepo.' }),
  // lesson 2: what did you do?
  W({ id: 'delal', sl: 'delal', en: 'worked', enAlts: ['did', 'was working'], slAlts: ['delala'], pos: 'verb', notes: 'Past of delam. A woman says delala: delala sem. Kaj si delal? = What did you do?' }),
  W({ id: 'gledal', sl: 'gledal', en: 'watched', enAlts: ['was watching'], slAlts: ['gledala'], pos: 'verb', notes: 'Past of gledam: gledal / gledala sem.' }),
  W({ id: 'poslusal', sl: 'poslušal', en: 'listened to', enAlts: ['listened', 'was listening to'], slAlts: ['poslušala'], pos: 'verb', notes: 'Past of poslušam: poslušal / poslušala sem.' }),
  W({ id: 'spal', sl: 'spal', en: 'slept', enAlts: ['was sleeping'], slAlts: ['spala'], pos: 'verb', notes: 'Past of spim: spal / spala sem.' }),
  // lesson 3: where did you go?
  W({ id: 'sem_sel', sl: 'sem šel', en: 'I went', slAlts: ['sem šla', 'šel sem', 'šla sem'], pos: 'phrase', notes: 'The past of grem is irregular: šel (man), šla (woman).' }),
  W({ id: 'si_sel', sl: 'si šel', en: 'you went', slAlts: ['si šla'], pos: 'phrase', notes: 'Informal (ti). Kam si šel? = Where did you go?' }),
  W({ id: 'smo_sli', sl: 'smo šli', en: 'we went', slAlts: ['smo šle', 'šli smo', 'šle smo'], pos: 'phrase', notes: 'A group with at least one man: šli. Only women: šle.' }),
  // lesson 4: eating, drinking, buying
  W({ id: 'jedel', sl: 'jedel', en: 'ate', enAlts: ['had', 'was eating'], slAlts: ['jedla'], pos: 'verb', notes: 'Irregular: jedel (man), jedla (woman).' }),
  W({ id: 'pil', sl: 'pil', en: 'drank', enAlts: ['had', 'was drinking'], slAlts: ['pila'], pos: 'verb', notes: 'Past of pijem: pil / pila sem.' }),
  W({ id: 'kupil', sl: 'kupil', en: 'bought', slAlts: ['kupila'], pos: 'verb', notes: 'A woman says kupila: kupila sem kruh.' }),
  W({ id: 'za_zajtrk', sl: 'za zajtrk', en: 'for breakfast', pos: 'phrase', notes: 'Also: za kosilo (for lunch), za večerjo (for dinner).' }),
  // lesson 5: how was it?
  W({ id: 'kako_je_bilo', sl: 'kako je bilo', en: 'how was it', pos: 'phrase' }),
  W({ id: 'super', sl: 'super', en: 'great', enAlts: ['super', 'awesome'], pos: 'adj', notes: 'Very common and casual. Never changes its ending.' }),
  W({ id: 'zabavno', sl: 'zabavno', en: 'fun', enAlts: ['entertaining'], pos: 'adv', notes: 'Bilo je zabavno. = It was fun.' }),
  W({ id: 'dolgocasno', sl: 'dolgočasno', en: 'boring', pos: 'adv', notes: 'Bilo je dolgočasno. = It was boring.' }),
];

export const sentences = [
  // lesson 1
  S({ id: 'vceraj_doma', sl: 'Včeraj sem bil doma.', slAlts: ['Včeraj sem bila doma.', 'Bil sem doma včeraj.', 'Bila sem doma včeraj.'], en: 'I was at home yesterday.', enAlts: ['Yesterday I was at home.'], words: ['vceraj', 'sem_bil', 'doma'] }),
  S({ id: 'kje_si_bil', sl: 'Kje si bila včeraj?', slAlts: ['Kje si bil včeraj?'], en: 'Where were you yesterday?', words: ['kje', 'si_bil', 'vceraj'] }),
  S({ id: 'bil_v_kinu', sl: 'Bil sem v kinu.', slAlts: ['Bila sem v kinu.'], en: 'I was at the cinema.', enAlts: ['I was in the cinema.', 'I was at the movies.'], words: ['sem_bil', 'kino'] }),
  S({ id: 'bila_na_univerzi', sl: 'Bila sem na univerzi.', slAlts: ['Bil sem na univerzi.'], en: 'I was at the university.', words: ['sem_bil', 'univerza'] }),
  S({ id: 'vceraj_lepo', sl: 'Včeraj je bilo lepo.', en: 'It was nice yesterday.', enAlts: ['Yesterday it was nice.', 'The weather was nice yesterday.', 'Yesterday the weather was nice.'], slAlts: ['Lepo je bilo včeraj.'], words: ['vceraj', 'je_bilo', 'lepo'] }),
  // lesson 2
  S({ id: 'kaj_si_delal', sl: 'Kaj si delal včeraj?', slAlts: ['Kaj si delala včeraj?', 'Kaj si včeraj delal?', 'Kaj si včeraj delala?'], en: 'What did you do yesterday?', words: ['kaj', 'delal', 'vceraj'] }),
  S({ id: 'gledala_film', sl: 'Gledala sem film.', slAlts: ['Gledal sem film.'], en: 'I watched a film.', enAlts: ['I watched a movie.', 'I was watching a film.', 'I was watching a movie.'], words: ['gledal', 'film'] }),
  S({ id: 'poslusal_glasbo', sl: 'Poslušal sem glasbo.', slAlts: ['Poslušala sem glasbo.'], en: 'I listened to music.', enAlts: ['I was listening to music.'], words: ['poslusal', 'glasba'] }),
  S({ id: 'delal_v_knjiznici', sl: 'Včeraj sem delal v knjižnici.', slAlts: ['Včeraj sem delala v knjižnici.'], en: 'Yesterday I worked in the library.', enAlts: ['I worked in the library yesterday.', 'I worked at the library yesterday.', 'Yesterday I worked at the library.'], words: ['vceraj', 'delal', 'knjiznica'] }),
  S({ id: 'spala_do_devetih', sl: 'V soboto sem spala do devetih.', slAlts: ['V soboto sem spal do devetih.'], en: 'On Saturday I slept until nine.', enAlts: ['I slept until nine on Saturday.', 'On Saturday I slept till nine.'], words: ['spal', 'sobota'] }),
  // lesson 3
  S({ id: 'sel_v_kino', sl: 'Šel sem v kino.', slAlts: ['Šla sem v kino.'], en: 'I went to the cinema.', enAlts: ['I went to the movies.'], words: ['sem_sel', 'kino'] }),
  S({ id: 'kam_si_sel', sl: 'Kam si šla?', slAlts: ['Kam si šel?'], en: 'Where did you go?', words: ['kam', 'si_sel'] }),
  S({ id: 'sel_na_sprehod', sl: 'Včeraj sem šel na sprehod.', slAlts: ['Včeraj sem šla na sprehod.'], en: 'Yesterday I went for a walk.', enAlts: ['I went for a walk yesterday.'], words: ['vceraj', 'sem_sel', 'sprehod'] }),
  S({ id: 'smo_sli_na_pohorje', sl: 'V soboto smo šli na Pohorje.', slAlts: ['V soboto smo šle na Pohorje.'], en: 'On Saturday we went to Pohorje.', enAlts: ['We went to Pohorje on Saturday.'], words: ['sobota', 'smo_sli'] }),
  S({ id: 'sli_smo_na_kavo', sl: 'Šli smo na kavo.', slAlts: ['Šle smo na kavo.'], en: 'We went for a coffee.', enAlts: ['We went for coffee.', 'We went out for a coffee.'], words: ['smo_sli', 'na_kavo'] }),
  // lesson 4
  S({ id: 'za_zajtrk_burek', sl: 'Za zajtrk sem jedel burek.', slAlts: ['Za zajtrk sem jedla burek.'], en: 'I had a burek for breakfast.', enAlts: ['For breakfast I had a burek.', 'I ate a burek for breakfast.', 'For breakfast I ate a burek.'], words: ['za_zajtrk', 'jedel', 'burek'] }),
  S({ id: 'pila_kavo', sl: 'Pila sem kavo.', slAlts: ['Pil sem kavo.'], en: 'I drank coffee.', enAlts: ['I drank a coffee.', 'I had a coffee.', 'I had coffee.'], words: ['pil', 'kava'] }),
  S({ id: 'kaj_si_jedel', sl: 'Kaj si jedel?', slAlts: ['Kaj si jedla?', 'Kaj ste jedli?'], en: 'What did you eat?', enAlts: ['What did you have to eat?'], words: ['kaj', 'jedel'] }),
  S({ id: 'kupila_kruh', sl: 'V pekarni sem kupila kruh.', slAlts: ['V pekarni sem kupil kruh.', 'Kruh sem kupila v pekarni.', 'Kruh sem kupil v pekarni.', 'Kupila sem kruh v pekarni.', 'Kupil sem kruh v pekarni.'], en: 'I bought bread at the bakery.', enAlts: ['At the bakery I bought bread.', 'I bought bread in the bakery.', 'I bought some bread at the bakery.'], words: ['pekarna', 'kupil', 'kruh'] }),
  // lesson 5
  S({ id: 'kako_je_bilo', sl: 'Kako je bilo?', en: 'How was it?', words: ['kako_je_bilo'] }),
  S({ id: 'bilo_je_super', sl: 'Bilo je super!', en: 'It was great!', enAlts: ['It was super!', 'It was awesome!'], slAlts: ['Super je bilo!'], words: ['je_bilo', 'super'] }),
  S({ id: 'bilo_je_zabavno', sl: 'Bilo je zelo zabavno.', en: 'It was a lot of fun.', enAlts: ['It was very fun.', 'It was really fun.', 'It was great fun.'], slAlts: ['Zelo zabavno je bilo.'], words: ['je_bilo', 'zelo', 'zabavno'] }),
  S({ id: 'bilo_je_dolgocasno', sl: 'Bilo je dolgočasno.', en: 'It was boring.', words: ['je_bilo', 'dolgocasno'] }),
  S({ id: 'film_je_bil_dober', sl: 'Film je bil dober.', en: 'The film was good.', enAlts: ['The movie was good.'], words: ['film'] }),
  S({ id: 'kava_je_bila_dobra', sl: 'Kava je bila dobra.', en: 'The coffee was good.', words: ['kava'] }),
  S({ id: 'kosilo_je_bilo_dobro', sl: 'Kosilo je bilo dobro.', en: 'The lunch was good.', enAlts: ['Lunch was good.'], words: ['kosilo'] }),
];

export const tips = [
  T({
    id: 'past-tense',
    title: 'Yesterday: the past tense',
    body: [
      'Slovenian has one past tense, and it is easy to build: **sem** (I am) + the **l-form** of the verb.',
      'The l-form shows who did it: a man says **bil**, a woman says **bila**. Sem still takes **second place**: Včeraj **sem** bil doma. / Bil **sem** doma.',
    ],
    table: {
      head: ['', 'a man', 'a woman'],
      rows: [
        ['I was', 'sem **bil**', 'sem **bila**'],
        ['you were', 'si **bil**', 'si **bila**'],
        ['he / she was', 'je **bil**', 'je **bila**'],
        ['it was', 'je **bilo**', ''],
      ],
    },
    examples: [
      { sl: 'Včeraj sem bil doma.', en: 'I was at home yesterday.', note: 'a man' },
      { sl: 'Včeraj sem bila doma.', en: 'I was at home yesterday.', note: 'a woman' },
      { sl: 'Včeraj je bilo lepo.', en: 'It was nice yesterday.' },
    ],
    callout: 'In the app, both bil and bila are always right when you talk about yourself.',
  }),
  T({
    id: 'past-l-form',
    title: 'Making the l-form',
    body: [
      'Most verbs make the l-form from the dictionary form: drop **-ti**, add **-l** (man) or **-la** (woman).',
      'A few everyday verbs are irregular. Learn them as words: **šel / šla** (went), **jedel / jedla** (ate).',
    ],
    table: {
      head: ['now', 'past (man)', 'past (woman)'],
      rows: [
        ['delam', 'delal', 'delala'],
        ['gledam', 'gledal', 'gledala'],
        ['pijem', 'pil', 'pila'],
        ['spim', 'spal', 'spala'],
        ['grem', '**šel**', '**šla**'],
      ],
    },
    examples: [
      { sl: 'Gledal sem film.', en: 'I watched a film.' },
      { sl: 'Šla sem v kino.', en: 'I went to the cinema.' },
      { sl: 'Šli smo na kavo.', en: 'We went for a coffee.', note: 'a group: -li' },
    ],
  }),
  T({
    id: 'past-agree',
    title: 'The film was good',
    body: ['When a thing "was", the l-form matches the thing\'s gender, just like "good" does.'],
    table: {
      head: ['Gender', 'was', 'Example'],
      rows: [
        ['masculine', 'je **bil**', 'Film je bil dober.'],
        ['feminine', 'je **bila**', 'Kava je bila dobra.'],
        ['neuter', 'je **bilo**', 'Kosilo je bilo dobro.'],
      ],
    },
    examples: [
      { sl: 'Film je bil dober.', en: 'The film was good.' },
      { sl: 'Kava je bila dobra.', en: 'The coffee was good.' },
      { sl: 'Kosilo je bilo dobro.', en: 'The lunch was good.' },
    ],
    callout: 'Bilo je super! works for anything: a party, a trip, a weekend.',
  }),
];

export const unit: Unit = {
  id: 'u13',
  index: 13,
  section: 2,
  title: 'What I did',
  description: 'Talk about yesterday and the weekend.',
  region: 'maribor',
  color: 'gentian',
  guide: [],
  lessons: [
    lesson({
      id: 'u13l1',
      title: 'Where were you?',
      subtitle: 'včeraj · sem bil · je bilo',
      tip: 'past-tense',
      cast: 'nika',
      newWords: ['vceraj', 'sem_bil', 'si_bil', 'je_bilo'],
      exercises: [
        teach('vceraj'),
        teach('sem_bil'),
        tiles('vceraj_doma', 'sl-en'),
        teach('si_bil'),
        choose('kje_si_bil', 'sl-en', ['Where are you today?', 'Where were you on Saturday?']),
        tiles('bil_v_kinu', 'en-sl'),
        teach('je_bilo'),
        tiles('vceraj_lepo', 'en-sl'),
        fill('vceraj_lepo', 'bilo', ['bil', 'bila']),
        talk('nika', [['nika', 'Kje si bil včeraj?', 'Where were you yesterday?']], 'Answer: at home', ['Doma.', 'Domov.', 'Jutri.'], 'At home.', ['doma']),
        tiles('bila_na_univerzi', 'sl-en'),
        match('vceraj', 'sem_bil', 'si_bil', 'je_bilo'),
        listenS('bil_v_kinu'),
        typeS('vceraj_doma'),
      ],
    }),
    lesson({
      id: 'u13l2',
      title: 'What did you do?',
      subtitle: 'delal · gledal · poslušal · spal',
      tip: 'past-l-form',
      cast: 'nika',
      newWords: ['delal', 'gledal', 'poslusal', 'spal'],
      exercises: [
        teach('delal'),
        tiles('kaj_si_delal', 'sl-en'),
        teach('gledal'),
        tiles('gledala_film', 'en-sl'),
        teach('poslusal'),
        choose('poslusal_glasbo', 'sl-en', ['I listen to music.', 'I watched a film.']),
        teach('spal'),
        tiles('spala_do_devetih', 'sl-en'),
        talk('nika', [['nika', 'Kaj si delala včeraj?', 'What did you do yesterday?']], 'Say you watched a film', ['Gledala sem film.', 'Gledam film.', 'Grem v kino.'], 'I watched a film.', ['gledal', 'film']),
        tiles('delal_v_knjiznici', 'en-sl'),
        match('delal', 'gledal', 'poslusal', 'spal'),
        listenS('gledala_film'),
        typeS('poslusal_glasbo'),
      ],
    }),
    lesson({
      id: 'u13l3',
      title: 'Where did you go?',
      subtitle: 'šel · šla · smo šli',
      cast: 'luka',
      newWords: ['sem_sel', 'si_sel', 'smo_sli'],
      exercises: [
        teach('sem_sel'),
        tiles('sel_v_kino', 'en-sl'),
        teach('si_sel'),
        tiles('kam_si_sel', 'sl-en'),
        choose('sel_na_sprehod', 'sl-en', ['Tomorrow I am going for a walk.', 'Yesterday I was at home.']),
        teach('smo_sli'),
        tiles('smo_sli_na_pohorje', 'sl-en'),
        tiles('sli_smo_na_kavo', 'en-sl'),
        talk('luka', [['luka', 'Kam si šel v soboto?', 'Where did you go on Saturday?']], 'Say you went to Pohorje', ['Šel sem na Pohorje.', 'Grem na Pohorje.', 'Bil sem doma.'], 'I went to Pohorje.', ['sem_sel']),
        match('sem_sel', 'si_sel', 'smo_sli', 'vceraj'),
        listenS('kam_si_sel'),
        typeS('sel_na_sprehod'),
      ],
    }),
    lesson({
      id: 'u13l4',
      title: 'What did you eat?',
      subtitle: 'jedel · pil · kupil',
      cast: 'gregor',
      newWords: ['jedel', 'za_zajtrk', 'pil', 'kupil'],
      exercises: [
        teach('jedel'),
        teach('za_zajtrk'),
        tiles('za_zajtrk_burek', 'sl-en'),
        teach('pil'),
        tiles('pila_kavo', 'en-sl'),
        choose('kaj_si_jedel', 'sl-en', ['What are you eating?', 'What did you drink?']),
        teach('kupil'),
        tiles('kupila_kruh', 'en-sl'),
        talk('gregor', [['gregor', 'Dober dan! Kaj ste jedli za zajtrk?', 'Good day! What did you have for breakfast?']], 'Say you had a burek', ['Jedla sem burek.', 'Burek, prosim.', 'Pila sem kavo.'], 'I had a burek.', ['jedel', 'burek']),
        match('jedel', 'pil', 'kupil', 'za_zajtrk'),
        listenS('pila_kavo'),
        typeS('kaj_si_jedel'),
      ],
    }),
    lesson({
      id: 'u13l5',
      title: 'How was it?',
      subtitle: 'kako je bilo · super · zabavno',
      tip: 'past-agree',
      cast: 'nika',
      newWords: ['kako_je_bilo', 'super', 'zabavno', 'dolgocasno'],
      exercises: [
        teach('kako_je_bilo'),
        tiles('kako_je_bilo', 'sl-en'),
        teach('super'),
        tiles('bilo_je_super', 'en-sl'),
        teach('zabavno'),
        choose('bilo_je_zabavno', 'sl-en', ['It was boring.', 'It is a lot of fun.']),
        teach('dolgocasno'),
        tiles('bilo_je_dolgocasno', 'sl-en'),
        tiles('film_je_bil_dober', 'en-sl'),
        choose('kava_je_bila_dobra', 'sl-en', ['The coffee is good.', 'The tea was good.']),
        fill('kosilo_je_bilo_dobro', 'bilo', ['bil', 'bila']),
        talk('nika', [['nika', 'Kako je bilo v kinu?', 'How was it at the cinema?']], 'Say it was great', ['Bilo je super!', 'Kako je bilo?', 'Grem v kino.'], 'It was great!', ['je_bilo', 'super']),
        match('kako_je_bilo', 'super', 'zabavno', 'dolgocasno'),
        listenS('bilo_je_super'),
        typeS('bilo_je_zabavno'),
      ],
    }),
  ],
};

export const stories = [
  story({
    id: 'story-saturday',
    title: 'So, how was Saturday?',
    blurb: 'Alex went up Pohorje. Nika had a very different weekend.',
    cast: 'nika',
    after: 'u13l5',
    words: ['vceraj', 'sem_bil', 'gledal', 'zabavno'],
    beats: [
      feel('happy', line('nika', 'Živjo, Alex! Kako je bilo v soboto?', 'Hi, Alex! How was Saturday?')),
      say('Say it was great', ['Bilo je super!', 'Bilo je dolgočasno.', 'Grem domov.'], 'It was great!'),
      feel('talking', line('nika', 'Super! Kaj si delal?', 'Great! What did you do?')),
      say('Say you went to Pohorje', ['Šel sem na Pohorje.', 'Grem na Pohorje.', 'Bil sem doma.'], 'I went to Pohorje.'),
      feel('talking', line('nika', 'Jaz sem bila doma.', 'I was at home.')),
      feel('talking', hear('nika', 'Spala sem do devetih.', 'I slept until nine.', ['spim', 'devet'])),
      tf('Nika went to Pohorje too.', false, '"Jaz sem bila doma": Nika was at home.'),
      feel('talking', line('nika', 'Potem sem gledala film.', 'Then I watched a film.')),
      why('What did Nika do after she got up?', ['She watched a film', 'She went for a walk', 'She worked in the library'], '"Potem sem gledala film": then I watched a film.'),
      feel('sad', gap('nika', 'Bilo je dolgočasno!', 'It was boring!', 'dolgočasno', ['zabavno', 'super'], 'Nika sighs: the film was boring.')),
      say('Suggest going for a coffee', ['Gremo na kavo?', 'Kako je bilo?', 'Lahko noč!'], 'Shall we go for a coffee?'),
      feel('happy', line('nika', 'Ja! Gremo!', "Yes! Let's go!")),
      pairs('vceraj', 'sem_bil', 'gledal', 'zabavno'),
    ],
  }),
];

export const podcasts = [];
