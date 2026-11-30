// Writes scripts/seeds/sections.json: the progress seed with units 1–7 finished and unit 8 half done,
// so the Sections page shows real progress and the map has several coloured units open.
import fs from 'node:fs';
import { UNITS } from '../src/content/units.ts';

const base = JSON.parse(fs.readFileSync('scripts/seeds/progress.json', 'utf8'));
const lessons: Record<string, unknown> = {};
const rec = (perfect: boolean) => ({ completions: 1, bestAccuracy: perfect ? 1 : 0.9, perfect, lastAt: '2026-11-29T10:00:00.000Z' });
UNITS.slice(0, 7).forEach((u) => u.lessons.forEach((l, i) => (lessons[l.id] = rec(i % 3 === 0))));
UNITS[7].lessons.slice(0, 2).forEach((l) => (lessons[l.id] = rec(false)));
base.state.lessons = lessons;
base.state.claimedChests = UNITS.slice(0, 7).flatMap((u) => u.lessons.flatMap((_, i) => (i === 2 || i === u.lessons.length - 1 ? [`chest-${u.id}-${i + 1}`] : [])));
fs.writeFileSync('scripts/seeds/sections.json', JSON.stringify(base));
console.log(`sections seed: ${Object.keys(lessons).length} lessons done`);
