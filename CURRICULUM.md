# Slovingo curriculum & teaching method

## How Duolingo teaches, and what Slovingo copies (the method, not the look)

| Duolingo principle (published) | What it means | In Slovingo |
|---|---|---|
| **Learn by doing**: patterns are picked up from examples, with short optional tips | Little up-front grammar; you meet a word, then use it straight away | `teach` card → immediate recognition exercise → production. Grammar lives in short tip cards and the unit **guidebook** |
| **Easy → hard inside a lesson** (receptive before productive) | Recognize (pick/match/listen) before you produce (tiles → typing → dictation) | Lesson specs are ordered that way; **unit reviews** are mostly production |
| **Mix old and new** (Birdbrain picks familiar + challenging items) | Each lesson revisits older material | Every lesson interleaves **2 of your weakest/due words** from FSRS (`Review` chip) |
| **Mistakes come back at the end of the lesson** | A little spacing inside the lesson | Wrong answers are re-queued to the end |
| **Spaced repetition** (half-life regression at Duolingo) | Review just before you forget | FSRS (`ts-fsrs`) per word; Practice tab pulls due words |
| **Listening everywhere** | Every Slovenian prompt is read aloud; "tap what you hear" sentences | Neural voice clips for every word/sentence, auto-play, slow (turtle) button, **hear & build** and **dictation** exercises, correct answer spoken after each check |
| **Units → checkpoints, CEFR-aligned** | Units end in a review/checkpoint; course follows CEFR A1 → A2 | Each unit ends with a generated **Unit review** node + gold chest. Units map to CEFR A1 "survival" topics (below) |
| **Unit guidebook** | Key phrases + tips for the unit, with audio | Book button on each unit banner → key phrases (with audio) + grammar tips |
| **Stories** | Short illustrated scenes read line by line, with comprehension questions, "what do you say?", fill-the-gap and match-the-pairs woven in; no hearts | Story nodes (book) on the map after the lesson that teaches their phrases; the learner is "Alex", an Erasmus student; each cast member in their own voice |
| **Podcasts / Radio** | Audio episodes, mostly in the instruction language at first, with target-language guests and a few questions mid-episode | Podcast nodes (headphones) on the map: Zlatko hosts in English, the cast speaks Slovenian; transcript, slow mode, questions pause playback |
| **Short sessions + motivation** | 3–5 min lessons, streak, XP, leagues | Already built (streak, goal ring, XP, combo, chests, league) |

Sources: Duolingo blog: *The Duolingo Method* (5 principles), *How we learn how you learn* (spaced repetition/HLR), *Birdbrain*, *How are Duolingo courses evolving* (CEFR sections, ~800 words per CEFR level), Duolingo research (lessons of 12–15 exercises; skills with levels).

## What gets taught when (roadmap)

Basis: CEFR A1 and the Slovenian "survival level" (*preživetvena raven*) syllabus from the Center za slovenščino kot drugi in tuji jezik (Univ. of Ljubljana), whose A1 themes cover introductions, home, shopping, food, transport, services, health and free time. This is filtered for an Erasmus student living in Maribor.
Grammar rule: **cases only as fixed chunks first** (e.g. *eno kavo*, *v Mariboru*), named and explained only once the learner has used several of them.

| # | Unit (region) | Can-do goal | Grammar met (as chunks first) | Status |
|---|---|---|---|---|
| 1 | First words (Ljubljana) | greet, thank, introduce yourself | *ti / vi*, *sem*, *ime mi je* | ✅ 5 lessons + review |
| 2 | Numbers & the pekarna (Bled) | count 1–10, ask prices, order | noun gender, *en/ena/eno*, *prosim* | ✅ 5 + review |
| 3 | Getting around (Piran) | ask where things are, bus, tickets | *kje je*, *levo/desno*, *na/v* + place | ✅ 3 + review |
| 4 | Home in Maribor | dorm, uni, market, emergencies | dual in *dve jabolki*, *imam / nimam* | ✅ 4 + review |
| 5 | Meeting neighbours (Marta) | where you're from, languages, family | *Od kod si? Sem iz …*, *moj/moja/moje*, full *biti* | planned |
| 6 | Café & food | say what you want and like | *rad/rada imam*, *želim*, accusative as chunks (*kavo, vodo*) | planned |
| 7 | Time & days | days, *koliko je ura*, opening hours | numbers 11–100, *ob* + time | planned |
| 8 | Shopping | sizes, colours, cheap/expensive | adjective agreement | planned |
| 9 | Health | pharmacy, doctor, *boli me …* | *me boli*, imperatives as phrases | planned |
| 10 | Weekend in Maribor | Lent, Pohorje, plans with friends | present tense verbs, dual (*midva greva*) | planned |

Target for the full A1 section: ~600–800 words (Duolingo: ~800 per CEFR level).

## Voice

- All Slovenian audio is pre-rendered with Microsoft's neural `sl-SI` voices (Petra ♀, Rok ♂) via `npm run audio`, at authoring time (needs internet once). Clips ship in `public/audio/` and are precached, so audio works **offline and on every device** (no need for an iPhone Slovenian voice).
- Each character has their own voice shape (`src/lib/voices.ts`): narrator/Nika/Marta on Petra with different pitch & tempo, Gregor/Luka on Rok.
- After adding content, run `npm run audio` (incremental; only new strings are rendered). A unit test fails if any word or sentence is missing a clip.
- Note: `node-edge-tts` uses the Edge "Read aloud" service, which is fine for a personal project but isn't an official API. For publishing, re-render with Azure Speech (same voices, free tier) or the open Piper `sl_SI-artur` model: only `scripts/gen-audio.ts` changes.
- Have a native speaker listen through too: TTS can stress some words wrongly.

---

# Full course plan: A0 to B2 (written 2026-11-22)

Shape copied from Duolingo's newer courses: **sections per CEFR level**, each section a run of units, each unit with a **can-do title** (what you can do after it), a **guidebook** (key phrases + 1 to 3 tips) and a final **unit review**. Themes follow one Erasmus year in Maribor, then grow into living and working in Slovenia.

Rules that hold at every level:
- **Situation first, grammar second.** A form is met as a chunk in a scene, used a few times, and only then named in a tip.
- **Spiral.** Every grammar point comes back at least twice, later with more cases or tenses (Duolingo's Polish course repeats plurals in units 2 and 9 for the same reason).
- **Few new words per lesson:** A1 4 to 5, A2 5 to 6, B1 6 to 8, B2 8 to 10. Old words are recycled hard. Enforced in code (`paceNewWords` in `src/engine/build.ts` + a unit test): intro card before first use, a recognition exercise right after, at least 3 practice uses per new word.
- **Every unit has listening, speaking and a cast story.** Speaking exercises start in unit 1.
- **Accuracy:** every new sentence is `verified: false` and goes into `REVIEW.md` for a native speaker before it ships. Prefer fewer, safe sentences.

Size targets (Duolingo uses roughly 800 words per CEFR level): A1 about 700 words, A2 about 1,500 in total, B1 about 2,500 in total, B2 about 4,000 in total.

## Section 1: A1 "Survival in Maribor" (units 1 to 12): BUILT (2026-11-22)

All 12 units are playable: 54 lessons, a guidebook per unit (key phrases, grammar tips with tables, a "Good to know" page), a story per unit and 8 podcast episodes. Units 5 to 12 live in `src/content/a1/u5.ts` ... `u12.ts` (one file per unit). Every new word: at most 5 per lesson, introduced before use, practised 3+ times. Gendered "I" forms (rad / rada, študent / študentka, bolan / bolna) are always accepted both ways and shown alternately.

| # | Can-do title | Theme / scene | Grammar (chunk first, then named) |
|---|---|---|---|
| 1 | Greet people and say who you are | arriving, first hellos | *biti* (sem, si, je), *ti / vi*, *ime mi je* |
| 2 | Count, ask prices and order | pekarna, Gregor | numbers 1 to 10, gender, *en / ena / eno*, *eno kavo* (accusative chunk) |
| 3 | Find your way | Marprom bus, Luka | *kje je*, *levo / desno*, *v / na* + place (chunks) |
| 4 | Talk about your new home | dorm, market, uni, help | *imam / nimam*, first dual (*dve jabolki*) |
| 5 | Say where you are from and what you speak | meeting neighbours, Marta | *Od kod si? Sem iz ...*, *govorim*, *moj / moja / moje* |
| 6 | Say what you like and want | café on Lent | *rad / rada imam*, *želim*, present tense of -am verbs |
| 7 | Tell the time and plan your day | timetable, opening hours | numbers to 100, *ob* + time, days of the week |
| 8 | Shop for clothes and food | shopping centre, tržnica | adjective agreement (nominative), colours, *drago / poceni* |
| 9 | Explain what hurts | zdravstveni dom, lekarna | *boli me ...*, imperative chunks |
| 10 | Make weekend plans | Lent, Pohorje, Drava | present tense -im / -em verbs, *midva greva* (dual verbs) |
| 11 | Talk about your family | video call home | family words, *imam brata / sestro* (accusative), possessives |
| 12 | Describe your day | daily routine | reflexive *se*, frequency words |

## Section 2: A2 "Living like a local" (units 13 to 28): IN PROGRESS (unit 13 built 2026-12-02)

Unit files live in `src/content/a2/` (one per unit, same shape as `a1/`), wired in through `a2/index.ts`. Unit 13: 5 lessons, 19 words, 26 sentences, 3 tips (past tense, l-form, past agreement), story "So, how was Saturday?", plus the Sentence builder pattern "Včeraj sem …". Every "I" sentence accepts both bil and bila.

| # | Can-do title | Theme / scene | Grammar |
|---|---|---|---|
| 13 | Talk about what you did yesterday | first week recap | **past tense** (*sem bil / bila*, l-participle) |
| 14 | Say what you will do | exam season | **future** (*bom, boš ...*) |
| 15 | Use the accusative properly | shopping lists, cooking | accusative singular and plural, all genders |
| 16 | Count and measure things | recipes, market | **genitive** after numbers 5+, *veliko / malo*, quantities |
| 17 | Say what you do not have | flat problems | genitive of negation (*nimam časa*) |
| 18 | Talk about places | Maribor sights, Stara trta | **locative** (*v Mariboru, na Pohorju*) |
| 19 | Get things done in offices | upravna enota, bank, phone contract | formal *vi*, polite requests, documents |
| 20 | Give and help | gifts, favours | **dative** (*dam ti, pomagam mu*), *mi je všeč* |
| 21 | Travel by train and bus | Ljubljana, Graz, Ptuj | **instrumental** (*z vlakom, s prijatelji*), motion verbs |
| 22 | Say what you must, can and may do | house rules, student job | modals *moram, lahko, smem, hočem* |
| 23 | Compare things | flats, phones, ski runs | comparative and superlative |
| 24 | Talk about weather and seasons | Pohorje snow, summer at the Drava | weather words, months, dates, ordinals |
| 25 | Work a student job | študentski servis | job words, past and future mixed |
| 26 | Celebrate the Slovenian way | Martinovo, kurentovanje, Christmas | holiday words, dual and plural review |
| 27 | Give advice and instructions | helping a new Erasmus student | **imperative** (all persons) |
| 28 | Tell a short story | the year so far | tense review, linking words *potem, nato, ker* |

## Section 3: B1 "Fluent in everyday life" (units 29 to 46)

| # | Can-do title | Theme / scene | Grammar |
|---|---|---|---|
| 29 | Finish things or keep doing them | study habits | **verbal aspect** pairs (*delati / narediti*) |
| 30 | Talk about wishes and conditions | dream trips | **conditional** with *bi* and *če bi* |
| 31 | Connect ideas | essays, opinions | *ker, čeprav, da, ko, če*, word order |
| 32 | Describe people in detail | friends, flatmates | relative clauses (*ki*, *kateri*) |
| 33 | Report what others said | gossip from Marta | indirect speech, *da* clauses |
| 34 | Use all cases in the plural | lists, groups, crowds | plural and dual in all six cases |
| 35 | Talk about health and lifestyle | sport, food, sleep | aspect review, reflexive verbs |
| 36 | Handle problems and complaints | landlord, repairs, returns | polite complaints, conditional for politeness |
| 37 | Talk about university subjects | your faculty | academic words, word formation basics |
| 38 | Follow the news | local news, weather reports | impersonal *se*, numbers in cases |
| 39 | Discuss films, music and books | cinema, Festival Lent | giving opinions |
| 40 | Plan a trip around Slovenia | Bled, Piran, Soča valley | prefixed motion verbs |
| 41 | Write emails and messages | professor, landlord, friend | formal and informal register |
| 42 | Talk about work and careers | internships | future and conditional, CV words |
| 43 | Talk about history and traditions | Zlatorog legend, Maribor history | past tense narration, dates |
| 44 | Recognise the Maribor accent | Štajerska speech | common regional forms (recognition only) |
| 45 | Argue for and against | debates with Nika | opinion phrases, *vendar, zato* |
| 46 | Section review: a week in Slovenian | everything | mixed review |

## Section 4: B2 "Independent in Slovenian" (units 47 to 60)

| # | Can-do title | Theme / scene | Grammar / skill |
|---|---|---|---|
| 47 | Use aspect naturally | storytelling | aspect in past, future and imperatives |
| 48 | Talk about what could have been | regrets, alternatives | past conditional |
| 49 | Read longer texts | articles, blogs | participles and verbal adverbs (recognition) |
| 50 | Express nuance and attitude | politeness, irony | particles (*pa, že, še, saj*) |
| 51 | Build words | science, tech | prefixes, suffixes, compounds |
| 52 | Present a topic | seminar presentation | structuring a talk, academic register |
| 53 | Follow lectures and podcasts | university courses | long listening, note-taking |
| 54 | Negotiate and persuade | renting, job offers | conditional, concessive clauses |
| 55 | Discuss society and the environment | Drava, Pohorje forests, energy | abstract vocabulary |
| 56 | Use idioms and set phrases | everyday Slovenian | common idioms (verified list only) |
| 57 | Write formally | applications, reports | formal written style |
| 58 | Understand humour and culture | TV, comedy, sayings | cultural references |
| 59 | Talk about your future in Slovenia | staying after Erasmus | full tense and mood review |
| 60 | Final review: B2 checkpoint | everything | exam-style mixed review |

## Exercise mix by level

| Level | Recognise (pick, match, listen) | Build (tiles) | Produce (type, speak) |
|---|---|---|---|
| A1 | 50% | 30% | 20% |
| A2 | 35% | 30% | 35% |
| B1 | 25% | 20% | 55% |
| B2 | 15% | 10% | 75% |

## Stories and podcasts (added 2026-11-22)

Duolingo puts **stories** and **audio episodes** right on the path, between lessons, so reading and listening grow alongside the units. Slovingo does the same: every story and podcast has an `after` lesson and appears as its own node right behind it. They never block the trail and never cost hearts; finishing one gives XP and puts its words into the review deck.

**How they change level by level** (Duolingo does the same shift: early episodes are mostly the learner's language, later ones mostly the target language):

| Level | Stories | Podcasts |
|---|---|---|
| A1 | 10 to 16 beats. Slovenian lines from the lessons; English questions; tap any line for the English | Zlatko hosts in English; the guest speaks short Slovenian lines; 3 to 4 questions per episode |
| A2 | 15 to 25 beats, past and future tense, narrator lines in Slovenian. Questions start appearing in Slovenian | Half and half: Zlatko switches to Slovenian for the easy parts |
| B1 | 25 to 40 beats, two scenes per story, a twist at the end. All questions in Slovenian | Mostly Slovenian with an English recap at the end; transcript off by default |
| B2 | Short chapters (a mini-series per unit), longer narration, open questions ("Why did Nika leave?") | Fully Slovenian episodes, two speakers, natural speed; interviews and the Maribor accent |

**The learner in stories is "Alex", an Erasmus student in Maribor**: a stand-in, never the user's own name. Plots follow one Erasmus year (arrival, the dorm, the faculty, exams, Lent, Christmas, a trip home, coming back, the end of the year).

**Now playable** (9 stories, 4 episodes, all `verified: false` in `src/content/REVIEW.md`):

| After lesson | Type | Title | What happens |
|---|---|---|---|
| u1l3 | Podcast 1 | Ti or vi? | Nika and Marta show the two "you"s; *Lahko se tikava* and the dual |
| u1l4 | Story | A new friend | Alex meets Nika on campus; *študent / študentka* |
| u1l5 | Story | The neighbour | Babica Marta talks too fast; *Počasi, prosim* |
| u2l3 | Story | Coffee or tea? | Gregor talks Alex into coffee; *kava → kavo* |
| u2l5 | Story | Breakfast at Gregor's | Order, ask the price, pay by card |
| u2l5 | Podcast 2 | **The legend of Zlatorog** | Marta tells the Triglav legend (White Ladies, the Trenta hunter, the golden horns, the Triglav roses), Zlatko comments. Bled unit, because Triglav is the Julian Alps above Bled |
| u3l2 | Podcast 3 | On the bus with Luka | Tickets, *kje je*, directions, walking around Maribor |
| u3l3 | Story | The number six bus | Ask the way to the university |
| u4l1 | Story | First night in the dorm | Room, kitchen, key, toilet |
| u4l3 | Story | Apples from Marta | Saturday market; *dve jabolki* |
| u4l4 | Story | Lost at the faculty | Library, professor, *govorite* vs *govoriš* |
| u4l6 | Story | Plans for Pohorje | Coffee with Nika and Luka; *sta* (dual) |
| u4l6 | Podcast 4 | Nika's Maribor | Lent, the Old Vine, Festival Lent, Pohorje, *Gremo na kavo?* |

**Planned for later units** (one story per unit, one podcast every one or two units):

| Units | Stories | Podcasts |
|---|---|---|
| 5 to 12 (A1) | Marta's family photos; a café on Lent; the bus timetable mix-up; buying a winter coat; the pharmacy; Saturday on Pohorje; a video call home; a day in Alex's life | Slovenian names and nicknames; how Slovenians eat (*malica*, Sunday lunch); Maribor's Old Vine and the wine harvest; winter on Pohorje and the Golden Fox ski race |
| 13 to 28 (A2) | First week recap (past tense); exam week (future); cooking *štruklji* with Marta; the lost student card (offices); Martinovo with Gregor; *kurentovanje* in Ptuj; helping a new Erasmus student | Slovenia in 10 places; student life and *študentski servis*; Slovenian holidays; the Drava and its bridges |
| 29 to 46 (B1) | Two-scene stories with twists: the flatmate problem, the internship interview, the trip around Slovenia (Bled, Piran, the Soča valley). **Unit 43: "Zlatorog", the full legend as a Slovenian story** in past tense narration, the learner now reading what they first heard in English in unit 2 | Mostly Slovenian: Maribor's history, Slovenian music, the Maribor accent (recognition), interviews with the cast |
| 47 to 60 (B2) | A mini-series: Alex's last month in Maribor, decisions about staying, goodbye party on Lent | Fully Slovenian: the Zlatorog legend in literature (Rudolf Baumbach's 1877 poem and its Slovenian translation), Slovenian humour, the end-of-course episode where Zlatko says goodbye |

**The legend comes back three times** (spiral, like the grammar): A1 podcast in English with key Slovenian words (now), B1 story fully in Slovenian (unit 43, past tense narration), B2 podcast about how the legend became literature and a symbol (unit 58, culture).

## Not done yet (honest)

- Section 1 (A1, units 1 to 12) is built: 54 lessons, 17 stories, 8 podcast episodes, a guidebook per unit. Section 2 (A2) has unit 13; units 14 to 28 and Sections 3 to 4 are a plan, built one unit at a time.
- No data skeleton for units 5 to 60 yet: empty units in `src/content/units.ts` would show locked nodes with no lessons, so each unit is added only when it has verified sentences.
- A Slovenian teacher should check the grammar order, especially when the dual and verbal aspect are introduced.
