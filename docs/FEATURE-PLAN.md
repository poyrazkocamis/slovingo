# Feature plan (2026-11-23)

15 features chosen by the owner from the Duolingo research (docs/duolingo-archive/NOTES.md, NOTES-2.md, NOTES-3.md, DESIGN-RESEARCH.md, DUOLINGO-NOTES.md, APP-REVIEW.md).
Each feature is built in **its own session, one at a time, after the owner approves the next one**. Order below is the build order: earlier features are building blocks for later ones (new exercise types feed Legendary, tests, refresh and radio).

## Rules for every feature session
- Read first: `CLAUDE.md`, `PROGRESS.md`, `DECISIONS.md`, this file's section for your feature, and the research notes it cites.
- Work in the project folder on `master`. Small commits. `npm test` and `npm run build` green at every commit.
- Duolingo is a reference for *principles only*: no copied names, art, copy or colours. Our identity: Zlatko, the Maribor cast, Slovenian landscape palette, Fredoka + Nunito.
- **Slovenian content**: simple, common, high-confidence sentences only. Every new item `verified: false`. Reuse taught words where possible. After adding content run `npm run audio` (needs internet), `npm run lipsync`, `npm run review`.
- No emoji as icons, no gradients-everywhere, no "coming soon" in the main flow. Flat art: 2–3 tones, no outlines.
- Saves live in localStorage (`slovingo-save-v1`, Zustand persist, no version yet). New store fields must be optional with safe defaults so old saves keep working.
- Add Vitest tests for new logic. Screenshot every new screen at 375×812 (`node scripts/shot.mjs`, `node scripts/play.mjs`) into `/screenshots` and fix what looks off.
- Finish by appending a short entry to `PROGRESS.md` and one line per decision to `DECISIONS.md`, then a final commit. Report: what was built, what's not done, known issues.

Size: S ≈ 1–2 h, M ≈ half a day, L ≈ a day.

---

## 1. Fill in the blank (M)
**What:** two new lesson exercise kinds.
- `gap`: a Slovenian sentence with one blank; 3 option rows below; picking drops the word into the gap. Distractors are near-forms of the answer (kava / kavo / kave) via the existing `isNearForm`, so it trains endings.
- `gap2`: two blanks, options are pairs ("Dober … prosim").
- Correct footer shows "Meaning: <English>" (same as other Slovenian answers).
**Where:** `src/content/types.ts` (ExerciseSpec), `src/engine/types.ts`, `src/engine/build.ts` (resolveSpec + auto-generation from existing sentences so lessons get them without hand-authoring), `src/lesson/exercises.tsx`, `src/lesson/LessonPlayer.tsx`, `Lesson.module.css`.
**Content:** generated from existing sentences (no new Slovenian). Add a few hand-authored `gap` specs in Unit 2 (kava/kavo) and Unit 6.
**Done:** both kinds appear in lessons, keyboard and tap work, tests for generation and distractors.
**Research:** NOTES-2 §1.3, NOTES-3 §6 (story "select the missing phrase").

## 2. Type the number (S)
**What:** `number` exercise: giant digit (or price like `2,50 €`) and one input "Write it in Slovenian". Accepts listed alternatives and missing accents. Uses existing number vocab and the dual/plural price forms (en evro / dva evra / pet evrov).
**Where:** types, build, exercises, Lesson.module.css; add to Unit 2 (numbers & pekarna) and Unit 8 (shopping) lessons.
**Done:** shows up in number lessons and in practice; tests for accepted answers.
**Research:** NOTES-2 §1.3.

## 3. Audio match pairs (S)
**What:** `matchAudio`: left column = sound cards (speaker + little waveform bars, no text), right column = English. Tapping a sound card plays it. Matched pair reveals the Slovenian word. Hidden when no audio (same as other listening exercises) and when "Can't listen now" is on.
**Where:** types, build (one per lesson when audio is available), `MatchEx` variant in exercises.tsx.
**Done:** works in lessons and is reusable by the radio warm-up (feature 10).
**Research:** NOTES-2 §1.3, NOTES-3 §5.

## 4. Legendary replay (M)
**What:** a finished lesson node offers "Practise +5 XP" and a gold "Legendary +40 XP".
- Dark intro screen: Zlatko on a gold coin, horns shining ("Prove you're a legend").
- Run: same exercise pool, harder mix (more typing/tiles en-sl, no teach cards, no hints), **1 heart**, gold progress bar with a banked checkpoint at 50 % (+20 XP kept even if you fail).
- Fail: "So close" screen, try again. Pass: dark-gold finish screen, node turns legendary (distinct from "perfect").
- No gems in Slovingo: free, unlimited tries.
**Where:** `LessonPlayer` (mode prop), `build.ts` (legendary builder), `store/game.ts` (`legendary` flag on LessonRecord), `Home.tsx` popover + node style, new intro/finish components, `Results`.
**Done:** full loop works on a finished lesson; tests for builder and record.
**Research:** NOTES-2 §1.5, NOTES-3 §6.

## 5. Timed match game (M)
**What:** "Word rush" in the Practice tab: match pairs against a countdown ring. 3 rounds (90 s, 75 s, 60 s), pairs from learned words (SRS cards), XP per round cleared (5 / 10 / 15), best score saved. A miss costs 2 seconds; no hearts. Rising-pitch sound per match, combo shown on the ring.
**Where:** new `src/screens/WordRush.tsx` (+ CSS), route `#/rush`, Practice card, store `rushBest`, `sfx`.
**Done:** playable start to finish, results screen, tests for scoring/word selection.
**Research:** NOTES-3 §3.

## 6. Unit skip test (M)
**What:** "Jump here?" on the first locked unit header and section divider. Test = ~12 exercises from that unit's lessons (and the ones skipped), **5 test hearts** of its own (account hearts untouched), pep cards at 25/50/75 %. Pass: "You unlocked <unit>!" with Zlatko + confetti, skipped lessons marked done (flag `skipped`), their words added to SRS. Fail: friendly screen, nothing lost.
**Where:** build (test builder), LessonPlayer (test mode), progress/unlocking (`engine/progress.ts`), store, Home header button.
**Done:** pass and fail paths, unlocking tests (careful with the "unlock from furthest finished lesson" rule).
**Research:** NOTES-3 §7.

## 7. Daily Refresh + weak spot (M)
**What:** two Practice cards.
- **Daily refresh:** one seeded set per day (12 exercises from learned words, mixing new exercise types), bonus wood chest the first time each day.
- **Weak spot:** finds the grammar tip whose lessons' words have the lowest SRS strength; intro card with the tip title and one example (key word highlighted, speaker), then a 10-exercise session from those lessons.
**Where:** `screens/Practice.tsx`, `engine/build.ts`, `lib/srs.ts` (weakest-concept helper), store (`refreshDone[day]`).
**Done:** both start from Practice, chest once per day, tests for seeding and weakest-concept.
**Research:** NOTES-2 §1.1, NOTES-3 §3.

## 8. Story question ladder (M)
**What:** new story beats in `StoryPlayer`:
- `tf` true/false statement (big ✓ / ✗ cards)
- `chunk` "Which part means 'X'?": tap the chunk inside a sentence
- `missing` "Select the missing phrase" with a near-typo distractor
- `why` inference question
- `hear` "Form the sentence you hear": tiles fill a bubble
Then add 2–4 of these to each of the 17 stories (reusing story lines, no new Slovenian sentences where possible).
**Where:** `src/content/stories.ts` (beat types + data), `src/stories/StoryPlayer.tsx`, `Story.module.css`.
**Done:** every story uses at least two new beat types; play-extra script passes on all stories.
**Research:** NOTES-3 §6, NOTES-2 §1.4.

## 9. Story head expressions + covers (M)
**What:** each story line shows a small head avatar (cropped from the cast sprites) whose expression follows a per-line `mood` (neutral / happy / sad / talking for the speaker). Karaoke highlight of the current word while audio plays (word timings from the lip-sync data or even spacing). Story list gets square covers with one flat object per story (SVG, drawn in our style: burek, bus ticket, key, apple basket…).
**Limit:** the cast sprites only have idle/talking/happy/sad. Extra expressions (shocked, smug, cross) need new art; the `mood` field is built so they slot in later (cast redraw was not chosen this round).
**Where:** stories.ts (`mood`), StoryPlayer, Practice story list, new `src/components/StoryCover.tsx`.
**Done:** heads + karaoke in all stories, 17 covers.
**Research:** NOTES-2 §1.4, NOTES-3 §6, DUOLINGO-NOTES.md.

## 10. Radio-style podcast (L)
**What:** rework `PodcastPlayer` like a radio show:
- Warm-up: Zlatko introduces 3–4 key words, a second voice reads each twice in mixed order, then audio match pairs (feature 3).
- Playback: no transcript while playing. Studio scene: Zlatko at a desk (flat SVG: mic, mixer, script), the speaking guest in a round bubble with animated sound bars. Controls: back one line, pause, forward (disabled at the live point).
- Questions pause playback: "Select 3 words you hear" (near-twin distractors), true/false, final gist question in Slovenian with English gloss.
- Results (XP + accuracy) with "View transcript" (the current transcript view moves here).
Convert all 8 episodes' data (add warm-up words, 1–2 new question beats each).
**Where:** `src/stories/PodcastPlayer.tsx`, `Podcast.module.css`, `src/content/podcasts.ts`, new studio SVG component.
**Done:** all 8 episodes play in the new format; play-extra script passes.
**Research:** NOTES-3 §5, DUOLINGO-NOTES.md.

## 11. Phone call with the cast (M)
**What:** a cheap cousin of Duolingo's Video Call. Incoming-call screen (cast portrait, synthesised ringtone, accept/decline "later"). The character speaks short lines (pre-rendered voice, lip-sync); you answer by tapping one of 3 replies; off replies get an in-call reaction ("Kaj?") and a retry, never a red X. 60–90 s. Afterwards: transcript with translations + XP. Two calls to start: **Nika** (meet for coffee on Lent, after Unit 6) and **Luka** (the bus is late, after Unit 3). Shown on the map after their lesson, like stories, and in Practice.
**Where:** new `src/stories/CallPlayer.tsx` (+ CSS), `src/content/calls.ts`, route `#/call/:id`, map/Practice entries, `sfx` ringtone.
**Content:** ~20 new short Slovenian lines (verified: false) → audio + lip-sync + REVIEW.md.
**Done:** both calls playable end to end, words into SRS.
**Research:** NOTES-3 §2.

## 12. Maribor Adventures (L)
**What:** free-roam scenes (Duolingo Adventures, minus the 3D):
- One illustrated backdrop (flat SVG, our style) with 3–6 tappable hotspots (talk / read / pick / listen).
- One goal and a 2–3 item checklist chip ("Pozdravi", "Naroči", "Plačaj"), done in any order; an optional bonus goal.
- Branching chats with the cast: 2–3 reply options per node tagged correct / acceptable / off; off replies get an in-world reaction and a retry. Register matters (vi with strangers and Marta, ti with Nika).
- No hearts, no timer. End: 1–3 stars by first-try replies, XP, words into SRS.
- Data-driven engine (`src/content/adventures.ts`: backdrop, hotspots, goals, dialogue graph, learn list) so more scenes are data only.
**First scene:** **Gregor's pekarna**: buy a burek and a coffee within a budget (greet, order, read the price board, pay, say goodbye). Uses Units 1–2 vocabulary.
**Then (data only, if time):** Luka's bus, Marta's hallway, Nika at the faculty.
**Where:** new `src/adventure/` (engine + player + scene SVGs), route `#/adventure/:id`, map node (controller-style icon of our own) after Unit 2, Practice entry.
**Done:** pekarna scene fully playable, engine tests for the dialogue graph and goal completion.
**Research:** NOTES-3 §1 and §10A.

## 13. League upgrades (M)
**What:**
- After-lesson interstitial "You're N XP from moving up!" (or "You moved up to #2!") with the rows around you.
- League table: medals for ranks 1–3, green promotion zone and red demotion zone dividers.
- Week end: result screen (promoted / stayed / demoted) and tier persistence across weeks along the existing ladder (Pohorje → Bled → Piran → Zlatorog). Rivals stay local-only.
**Where:** `src/lib/league.ts`, `src/screens/League.tsx`, `src/lesson/Results.tsx` (interstitial), store (`leagueTier`, `lastLeagueWeek`).
**Done:** tiers move week to week (tests with fake dates), interstitial shows after lessons.
**Research:** NOTES-2 §3, NOTES.md §5.

## 14. Monthly challenge + badges (M)
**What:**
- Monthly challenge: "Complete 20 quests this month" bar with that month's badge at the end; shown on a Quests view and after daily quests.
- Daily quests get tiered chests (wood / silver / gold) per quest.
- Badges: monthly medallions (flat SVG, one Slovenian motif per month: Pohorje, Lent, Old Vine, Drava…) and achievement tiles on Profile with levels (streak "Ogenj", XP "Modrec", words learned, legendary lessons, league top-3).
**Where:** `src/lib/quests.ts`, new `src/lib/achievements.ts`, store (`monthQuests`, `badges`), Profile, a Quests sheet/screen, Results chain.
**Done:** counts are correct across days and months (tests), badges render, levels step up.
**Research:** NOTES-2 §3.

## 15. Sections "I can…" + unit colours (S)
**What:**
- Sections page (`#/sections`): each CEFR section as a card with level, progress bar, and Zlatko saying an "I can…" sentence in Slovenian (tap for English, audio).
- Per-unit colours: extend the palette tokens from 4 to ~8 unit colours (all Slovenia-inspired, defined in `tokens.css`) and apply one per unit across the sticky header, nodes and popovers.
**Where:** `src/content/sections.ts` (ican sl/en), new `src/screens/Sections.tsx`, `Home.tsx` (colours + link from the section divider), `tokens.css`, `types.ts` (Unit color).
**Content:** 4 short "I can" sentences (verified: false) + audio.
**Done:** page reachable from the map, colours distinct and readable (contrast checked).
**Research:** NOTES-2 §1.6 and §4.

---

## Status
| # | Feature | Session | Status |
|---|---|---|---|
| 1 | Fill in the blank | 2026-11-23 | done |
| 2 | Type the number | 2026-11-23 | done |
| 3 | Audio match pairs | 2026-11-29 | done |
| 4 | Legendary replay | 2026-11-29 | done |
| 5 | Timed match game | 2026-11-29 | done |
| 6 | Unit skip test | 2026-11-30 | done |
| 7 | Daily Refresh + weak spot | 2026-11-30 | done |
| 8 | Story question ladder | 2026-11-30 | done |
| 9 | Story head expressions + covers | 2026-11-30 | done |
| 10 | Radio-style podcast | 2026-11-30 | done |
| 11 | Phone call with the cast | 2026-11-30 | done |
| 12 | Maribor Adventures | 2026-11-30 | done |
| 13 | League upgrades | 2026-11-30 | done |
| 14 | Monthly challenge + badges | 2026-11-30 | done |
| 15 | Sections "I can…" + unit colours | 2026-11-30 | done |
