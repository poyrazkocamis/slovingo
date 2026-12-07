# Help build Slovingo

Slovingo is a free, playful app for learning Slovenian, made for Erasmus students arriving in Maribor. It started as one student's project and is now open to anyone who wants to help. You don't need to code to make a big difference.

**Try it:** https://poyrazkocamis.github.io/slovingo/ (best on a phone; in Safari, Share → Add to Home Screen).

**Quickest way to help:** use the app and tap **Report** when something is off. In a lesson, the answer sheet has a small **Report** button that fills in the exercise for you. Profile → *Help make Slovingo* has *Report a bug*, *Suggest something* and *Fix my Slovenian*. These open a GitHub issue form, so you need a free GitHub account.

---

## Ways to help

### 1. Native or fluent Slovenian speakers (most needed)
Every Slovenian sentence in the course is marked `verified: false` until a native speaker checks it.
- Open [`src/content/REVIEW.md`](src/content/REVIEW.md). It lists every sentence with its English meaning and a checkbox.
- Tick the ones that are correct and natural. For the rest, write the better version in the last column.
- Send it back as a pull request, or open a **Fix my Slovenian** issue for a single sentence.
- Also very useful: other ways to say the same thing that should be accepted as right answers.

You can review a unit at a time. Units 1–2 (greetings, numbers, the bakery) come first because every learner sees them.

### 2. Illustrators and animators
The characters are Zlatko (a golden-horned chamois, from the Zlatorog legend) and the people of Maribor: Nika, Gregor, Babica Marta and Luka.
- The style rules, palette and every pose we need are in [`CHARACTER-BRIEF.md`](CHARACTER-BRIEF.md): flat vector shapes, rounded geometry, 2–3 tones per colour, no gradients, no outlines.
- Zlatko is a layered SVG rig in `src/characters/Zlatko.tsx` (body, head, eyes, lids, mouth, horns, ears, legs as separate groups) with 7 states: idle, happy, sad, celebrate, worried, sleeping, talking. You can see them all at `#/dev`.
- Wanted: more cast moods, scene art for the Maribor Adventures (only the bakery has art so far), region illustrations for the map, chest and reward art, new cosmetics for Zlatko.
- Everything must be original. Please don't trace or copy other apps' characters.

### 3. Voices and sound
- Voice clips are in `public/audio`, made by `npm run audio` (neural TTS). Real human recordings of the cast would be amazing.
- Sound effects are synthesised in code (`src/lib/sound.ts`, Web Audio). Ideas for nicer sounds are welcome.

### 4. Course and content writers
- The full plan from A0 to B2 is in [`CURRICULUM.md`](CURRICULUM.md). Section 1 (A1) is built, and Section 2 has started with Unit 13.
- Content is plain TypeScript data in `src/content/` (units → lessons → exercises, plus vocabulary, sentences, tips, stories and radio episodes). The tests check it: every word is taught before it is asked, and no question has two right answers.
- Topics from real Erasmus life in Maribor are gold: the dorm, the faculty, Marprom buses, the market, Pohorje, Lent.

### 5. Developers
```
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest
npm run build
```
- Vite + React + TypeScript, Zustand for state, `ts-fsrs` for spaced repetition, `motion` for animation, `vite-plugin-pwa`.
- Read `DECISIONS.md` before changing behaviour: it explains why things are the way they are.
- Keep `npm test` and `npm run build` green. Small pull requests with a clear description are easiest to review.
- Check your screen at 375 × 630 (the real iPhone mini Safari viewport): `node scripts/fit-audit.mjs`.

### 6. Testers
Use it every day for a week and tell us what was boring, confusing, too fast or too slow. That's as useful as code.

---

## Ground rules
- Be kind. Many contributors are learners themselves.
- Original work only: no copied art, fonts, sounds or text from other apps.
- No accounts, ads or paid services are needed to use Slovingo, and that stays.
- By contributing you agree your work can be used in Slovingo.
