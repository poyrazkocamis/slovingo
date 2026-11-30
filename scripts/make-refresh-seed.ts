// Writes scripts/seeds/refresh.json: Units 1–3 done, every word reviewed a few days ago, and the words of the
// Unit 2 "dual" tip's lessons left fading (reviewed weeks ago) so the weak spot points at them.
// Usage: node scripts/make-refresh-seed.ts
import fs from 'node:fs';
import { UNITS } from '../src/content/units.ts';
import { newCard, review, type SrsCard } from '../src/lib/srs.ts';

const now = Date.now();
const ago = (d: number) => new Date(now - d * 86_400_000);
const lessons: Record<string, unknown> = {};
const srs: Record<string, SrsCard> = {};
for (const u of UNITS.slice(0, 3))
  for (const l of u.lessons) {
    lessons[l.id] = { completions: 1, bestAccuracy: 0.9, perfect: false, lastAt: ago(3).toISOString() };
    for (const w of l.newWords) srs[w] ??= review(review(newCard(ago(6)), 'good', ago(6)), 'good', ago(3));
  }
const dual = UNITS[1].lessons.find((l) => l.tip === 'dual')!;
for (const w of dual.newWords) srs[w] = review(newCard(ago(30)), 'hard', ago(30));

const state = {
  onboarded: true,
  notifyPrimed: true,
  name: 'Alex',
  dailyGoal: 50,
  xpTotal: 420,
  xpByDay: {},
  streak: { count: 0, best: 4, lastDay: null, frozenDays: [] },
  freezes: 1,
  hearts: 4,
  heartsUpdatedAt: now,
  lessons,
  chests: [],
  claimedChests: ['chest-u1-3', 'chest-u2-3'],
  cosmeticsOwned: ['scarf-soca'],
  cosmeticEquipped: 'scarf-soca',
  boostLessons: 0,
  srs,
  seenTips: UNITS.slice(0, 3).flatMap((u) => u.lessons.map((l) => l.tip).filter(Boolean)),
  lastOpen: now,
  practiceCount: 2,
  streakGoal: 7,
  // no refreshDone: an older save
};
fs.writeFileSync('scripts/seeds/refresh.json', JSON.stringify({ state, version: 0 }));
console.log('words', Object.keys(srs).length, 'lessons', Object.keys(lessons).length, 'dual words', dual.newWords.join(','));
