# Character brief: for AI vector generation (Recraft / Illustrator "Generate Vectors")

Goal: original Slovingo characters with the *quality bar* of top language apps: not a copy of any existing character. Never mention another brand or character in prompts.

## Style rules (paste into every prompt, or save as a Recraft custom style)
> Flat vector character illustration, built from a few big simple shapes (rounded rectangles, circles, soft triangles), bold readable silhouette, full body, chunky proportions with a big head, no outlines, flat fills with at most one darker shadow tone, no gradients, no texture, dark grey pupils with a small white highlight, exaggerated asymmetric expression, playful confident pose, plain white background, centered, lots of empty space.

Palette (hex, use only these + skin/hair tones): Soča turquoise #19b3b1, alpine green #4cc35a, warm gold #ffbd2e, poppy red #ff5a5f, sea blue #3a8ef0, cream #fff6e5, ink #22363a.

## Characters

| Character | Prompt (append the style rules) |
|---|---|
| **Zlatko** (mascot) | A cute chunky white-cream alpine chamois (mountain goat) with big curled golden horns, tiny hooves, huge round eyes, mischievous grin, one eyebrow raised, standing proudly with chest out |
| **Nika** | A cheerful 21-year-old Slovenian university student, teal hoodie, messy bun, backpack on one shoulder, mid-wave, big open-mouth laugh |
| **Gregor** | A proud round-bellied baker in his 40s, white apron and baker's cap, thick moustache, holding a loaf of bread up like a trophy, chin raised, eyes closed in pride |
| **Babica Marta** | A tiny chatty Slovenian grandmother, red polka-dot dress, grey bun, round glasses, leaning forward conspiratorially with one hand cupped to her mouth like sharing gossip |
| **Luka** | A laid-back city bus driver in his 30s, blue uniform cap, short beard, relaxed slouch, half-lidded eyes, thumbs up |

## Variants needed per character (same character, same style: use the first result as the style/character reference)
- `idle` (neutral pose), `happy` (big laugh), `sad/disappointed`, `talking` (mouth open)
- Zlatko extra: `celebrate` (jumping, arms/legs out, star eyes), `worried` (sweat drop, biting lip), `sleeping` (curled up, eyes closed), `peek` (only head + one hoof leaning in from the left edge)
- Mouth set for lip-sync (Zlatko first): closed, small open, wide open "a", round "o", smile "e/i"

## Export
- SVG, one file per pose: `zlatko-idle.svg`, `nika-happy.svg`, …
- Put them in `art/incoming/`. I'll clean the paths, split into layers (body, head, eyes, eyelids, mouth, arms/legs, props), and wire them into `<Zlatko state>` / `<CastMember>` with motion (blink, breathe, glance, mouth by word timing). A Rive version can follow later.

## Checklist before you send a design
- Recognisable as a silhouette (fill it black: still readable?)
- ≤ 3 colours per character + skin; no outlines; no gradients
- Face readable at 48 px
- Looks like *ours* (Slovenian details), not like any app's existing character
