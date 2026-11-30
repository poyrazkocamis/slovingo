import { describe, expect, it } from 'vitest';
import { buildMap, currentLessonId } from './progress';
import { LocalLeagueSource, rivalXp, userWeekXp } from '../lib/league';
import { STORIES } from '../content/stories';
import { PODCASTS, podcastParts } from '../content/podcasts';
import { LESSON_BY_ID } from '../content/units';
import { VOCAB_BY_ID } from '../content/vocab';

describe('map progression', () => {
  it('starts at the first lesson with everything else locked', () => {
    const map = buildMap({ lessons: {}, claimedChests: [] });
    const lessons = map.flatMap((u) => u.nodes).filter((n) => n.kind === 'lesson');
    expect(lessons[0]).toMatchObject({ id: 'u1l1', status: 'current' });
    expect(lessons.slice(1).every((n) => n.kind === 'lesson' && n.status === 'locked')).toBe(true);
    expect(currentLessonId({ lessons: {}, claimedChests: [] })).toBe('u1l1');
  });
  it('unlocks the next lesson and marks perfect ones', () => {
    const rec = { u1l1: { perfect: true }, u1l2: { perfect: false } };
    const map = buildMap({ lessons: rec, claimedChests: [] });
    const nodes = map[0].nodes.filter((n) => n.kind === 'lesson');
    expect(nodes.map((n) => n.kind === 'lesson' && n.status)).toEqual(['perfect', 'done', 'current', 'locked', 'locked', 'locked', 'locked']);
  });
  it('the unit review opens when the unit is done and does not block the next unit', () => {
    const rec = Object.fromEntries(['u1l1', 'u1l2', 'u1l3', 'u1l4', 'u1l5', 'u1l6'].map((id) => [id, { perfect: false }]));
    const map = buildMap({ lessons: rec, claimedChests: [] });
    const review = map[0].nodes.find((n) => n.kind === 'lesson' && n.lesson.review);
    expect(review).toMatchObject({ id: 'u1-review', status: 'current' });
    expect(map[1].nodes[0]).toMatchObject({ id: 'u2l1', status: 'current' });
    expect(currentLessonId({ lessons: rec, claimedChests: [] })).toBe('u2l1');
  });
  it('checkpoint chests become ready after their lesson and stay claimed', () => {
    const rec = { u1l1: { perfect: false }, u1l2: { perfect: false }, u1l3: { perfect: false } };
    let chest = buildMap({ lessons: rec, claimedChests: [] })[0].nodes.find((n) => n.kind === 'chest');
    expect(chest).toMatchObject({ id: 'chest-u1-3', status: 'ready' });
    chest = buildMap({ lessons: rec, claimedChests: ['chest-u1-3'] })[0].nodes.find((n) => n.kind === 'chest');
    expect(chest).toMatchObject({ status: 'claimed' });
  });
});

describe('league (local-only)', () => {
  it('rival XP is deterministic and grows over the week', () => {
    const src = new LocalLeagueSource();
    const mon = new Date(2026, 10, 16, 20); // Monday evening
    const sun = new Date(2026, 10, 22, 22);
    const a = src.standings(0, mon);
    const b = src.standings(0, mon);
    expect(a).toEqual(b);
    const total = (d: Date) => src.standings(0, d).reduce((s, c) => s + c.xp, 0);
    expect(total(sun)).toBeGreaterThan(total(mon));
    expect(a).toHaveLength(10);
    expect(a.filter((c) => c.isYou)).toHaveLength(1);
  });
  it('sorts the learner by weekly XP', () => {
    const src = new LocalLeagueSource();
    const top = src.standings(99999, new Date(2026, 10, 20));
    expect(top[0].isYou).toBe(true);
  });
  it('sums only this week for the learner', () => {
    const now = new Date(2026, 10, 21); // Saturday
    expect(userWeekXp({ '2026-11-16': 10, '2026-11-21': 5, '2026-11-15': 100 }, now)).toBe(15);
  });
  it('rival XP never negative', () => {
    expect(rivalXp({ id: 'x', name: 'X', from: 'XX', pace: 100, skipChance: 0, avatar: { bg: '', hair: '', skin: '', style: 0 } }, new Date(2026, 10, 16, 0, 1))).toBeGreaterThanOrEqual(0);
  });
});

describe('stories & podcasts', () => {
  it('unlock after an existing lesson and reference real words', () => {
    for (const s of [...STORIES, ...PODCASTS]) {
      expect(LESSON_BY_ID[s.after], s.id).toBeTruthy();
      s.words.forEach((w) => expect(VOCAB_BY_ID[w], `${s.id}: ${w}`).toBeTruthy());
    }
    for (const s of STORIES)
      for (const b of s.beats)
        if (b.t === 'pairs')
          b.words.forEach((w) => {
            expect(VOCAB_BY_ID[w], `${s.id}: ${w}`).toBeTruthy();
            expect(VOCAB_BY_ID[w].sl.toLowerCase(), `${s.id}: ${w} is the same in both languages`).not.toBe(VOCAB_BY_ID[w].en.toLowerCase());
          });
  });
  it('gap words appear in their line and every story ends with pairs', () => {
    for (const s of STORIES) {
      for (const b of s.beats) if (b.t === 'gap') expect(b.sl.includes(b.gap), `${s.id}: ${b.gap}`).toBe(true);
      expect(s.beats.at(-1)?.t, s.id).toBe('pairs');
    }
  });
  it('questions have one right answer plus distractors', () => {
    for (const s of STORIES) for (const b of s.beats) if (b.t === 'ask' || b.t === 'say') expect(new Set(b.options).size, s.id).toBe(b.options.length);
    for (const p of PODCASTS) for (const b of p.beats) if (b.t === 'q') expect(b.options.length, p.id).toBeGreaterThanOrEqual(2);
  });
  it('sit on the map after their lesson and open when it is done', () => {
    const before = buildMap({ lessons: {}, claimedChests: [] }).flatMap((u) => u.nodes);
    expect(before.find((n) => n.id === 'story-nika')).toMatchObject({ kind: 'story', status: 'locked' });
    const ids = before.map((n) => n.id);
    expect(ids.indexOf('story-nika')).toBeGreaterThan(ids.indexOf('u1l4'));
    const after = buildMap({ lessons: { u1l1: { perfect: true }, u1l2: { perfect: true }, u1l3: { perfect: true }, u1l4: { perfect: true } }, claimedChests: [] }).flatMap((u) => u.nodes);
    expect(after.find((n) => n.id === 'story-nika')).toMatchObject({ status: 'open' });
    expect(after.find((n) => n.id === 'pod-ti-vi')).toMatchObject({ kind: 'podcast', status: 'open' });
    // opening extras does not change which lesson is current
    expect(currentLessonId({ lessons: { u1l1: { perfect: true } }, claimedChests: [] })).toBe('u1l2');
  });
  it('podcast host lines split into English and Slovenian audio', () => {
    expect(podcastParts({ t: 'host', text: 'The first one is {ti|you}. Easy.' })).toEqual([
      { voice: 'zlatko_en', text: 'The first one is' },
      { voice: 'zlatko', text: 'ti' },
      { voice: 'zlatko_en', text: 'Easy.' },
    ]);
    expect(podcastParts({ t: 'sl', who: 'nika', sl: 'Živjo!', en: 'Hi!' })).toEqual([{ voice: 'nika', text: 'Živjo!' }]);
  });
  it('the Zlatorog legend is in the course', () => {
    expect(PODCASTS.some((p) => /zlatorog/i.test(p.title))).toBe(true);
  });
});

describe('unlocking', () => {
  it('a lesson added behind your progress opens without re-locking what you reached', () => {
    // finished the old unit 1 (u1l1..u1l5) and u2l1 before u1l6 existed
    const rec = Object.fromEntries(['u1l1', 'u1l2', 'u1l3', 'u1l4', 'u1l5', 'u2l1'].map((id) => [id, { perfect: false }]));
    const nodes = buildMap({ lessons: rec, claimedChests: [] }).flatMap((u) => u.nodes);
    expect(nodes.find((n) => n.id === 'u1l6')).toMatchObject({ status: 'current', frontier: false });
    expect(nodes.find((n) => n.id === 'u2l2')).toMatchObject({ status: 'current', frontier: true });
    expect(nodes.find((n) => n.id === 'u2l3')).toMatchObject({ status: 'locked' });
    expect(currentLessonId({ lessons: rec, claimedChests: [] })).toBe('u2l2');
  });
  it('the next unit opens as soon as the previous one is complete', () => {
    const u1 = ['u1l1', 'u1l2', 'u1l3', 'u1l4', 'u1l5', 'u1l6'];
    const map = buildMap({ lessons: Object.fromEntries(u1.map((id) => [id, { perfect: true }])), claimedChests: [] });
    expect(map[1].unlocked).toBe(true);
    expect(map[1].nodes[0]).toMatchObject({ id: 'u2l1', status: 'current' });
    expect(map[2].unlocked).toBe(false);
  });
});
