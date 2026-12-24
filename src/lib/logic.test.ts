import { describe, expect, it } from 'vitest';
import { checkAnswer, checkTiles, closestAnswer, normalize } from './answer';
import { reconcileStreak, recordActivity, streakStatus, emptyStreak } from './streak';
import { lessonXp, levelFor } from './xp';
import { currentHearts, loseHeart, MAX_HEARTS, REFILL_MS } from './hearts';
import { dueWords, newCard, review } from './srs';
import { rollChest } from './rewards';
import { addDays, daysBetween, weekId } from './date';

describe('answer checking', () => {
  it('ignores case and punctuation', () => {
    expect(checkAnswer('dober dan', ['Dober dan!'])).toEqual({ ok: true, exact: true });
    expect(checkAnswer('  DOBER   DAN ', ['Dober dan!']).ok).toBe(true);
  });
  it('accepts missing diacritics with an accents note', () => {
    const r = checkAnswer('stiri', ['štiri']);
    expect(r).toMatchObject({ ok: true, exact: false, note: 'accents', expected: 'štiri' });
    expect(checkAnswer('Lahko noc', ['Lahko noč']).ok).toBe(true);
  });
  it('accepts listed alternatives', () => {
    expect(checkAnswer('hello', ['hi', 'hello', 'hey']).ok).toBe(true);
    expect(checkAnswer('na svidenje', ['nasvidenje', 'na svidenje'])).toEqual({ ok: true, exact: true });
  });
  it('tolerates one typo in longer answers only', () => {
    expect(checkAnswer('nasvidenja', ['nasvidenje'])).toMatchObject({ ok: true, note: 'typo' });
    expect(checkAnswer('pes', ['pet']).ok).toBe(false);
  });
  it('a slip that lands on another real word form is a mistake, not a typo', () => {
    const isWord = (t: string) => ['kava', 'kavo', 'evro', 'evra', 'dva', 'dve', 'moj', 'moja', 'jabolki'].includes(t);
    expect(checkAnswer('Eno kava, prosim', ['Eno kavo, prosim.'], { isWord }).ok).toBe(false);
    expect(checkAnswer('Stane dva evro', ['Stane dva evra.'], { isWord }).ok).toBe(false);
    expect(checkAnswer('Dva jabolki, prosim', ['Dve jabolki, prosim.'], { isWord }).ok).toBe(false);
    expect(checkAnswer('To je moj soba', ['To je moja soba.'], { isWord }).ok).toBe(false);
    // a real typo still passes
    expect(checkAnswer('Eno kavo, prossim', ['Eno kavo, prosim.'], { isWord })).toMatchObject({ ok: true, note: 'typo' });
    expect(checkAnswer('nasvidenja', ['nasvidenje'], { isWord })).toMatchObject({ ok: true, note: 'typo' });
  });
  it('tiles get no typo tolerance (every tile is a real word)', () => {
    expect(checkTiles(['En', 'rogljiča', 'prosim'], ['En rogljič, prosim.']).ok).toBe(false);
  });
  it('after a miss, shows the right answer closest to what was written', () => {
    const accepted = ['Želim kavo, prosim.', 'Želim čaj, prosim.', 'Želim pico, prosim.'];
    expect(closestAnswer('Želim pica, prosim', accepted)).toBe('Želim pico, prosim.');
    expect(closestAnswer('', accepted)).toBe('Želim kavo, prosim.');
  });
  it('rejects wrong and empty answers', () => {
    expect(checkAnswer('hvala', ['prosim']).ok).toBe(false);
    expect(checkAnswer('', ['prosim']).ok).toBe(false);
  });
  it('apostrophes do not matter', () => {
    expect(checkAnswer("thats all thanks", ["That's all, thanks."]).ok).toBe(true);
  });
  it('checks tile order', () => {
    expect(checkTiles(['Eno', 'kavo', 'prosim'], ['Eno kavo, prosim.']).ok).toBe(true);
    expect(checkTiles(['kavo', 'Eno', 'prosim'], ['Eno kavo, prosim.']).ok).toBe(false);
  });
  it('normalizes', () => {
    expect(normalize('Živjo, Nika!')).toBe('živjo nika');
  });
});

describe('streak', () => {
  const d = '2026-11-21';
  it('starts at 1 and grows on consecutive days', () => {
    let s = recordActivity(emptyStreak(), d).streak;
    expect(s.count).toBe(1);
    s = recordActivity(s, addDays(d, 1)).streak;
    expect(s.count).toBe(2);
    // flying west across midnight: "today" is behind the last day, the streak stays
    expect(recordActivity(s, d).streak).toEqual(s);
    const again = recordActivity(s, addDays(d, 1));
    expect(again.extended).toBe(false);
    expect(again.streak.count).toBe(2);
  });
  it('reports milestones', () => {
    const s = { count: 2, best: 2, lastDay: d, frozenDays: [] };
    expect(recordActivity(s, addDays(d, 1)).milestone).toBe(3);
  });
  it('resets after a gap without freezes', () => {
    const s = { count: 5, best: 5, lastDay: d, frozenDays: [] };
    const r = reconcileStreak(s, 0, addDays(d, 3));
    expect(r.lost).toBe(true);
    expect(r.streak.count).toBe(0);
  });
  it('spends freezes to cover missed days', () => {
    const s = { count: 5, best: 5, lastDay: d, frozenDays: [] };
    const r = reconcileStreak(s, 2, addDays(d, 3)); // missed 2 days
    expect(r.lost).toBe(false);
    expect(r.freezes).toBe(0);
    expect(r.streak.count).toBe(5);
    expect(recordActivity(r.streak, addDays(d, 3)).streak.count).toBe(6);
  });
  it('status', () => {
    const s = { count: 1, best: 1, lastDay: d, frozenDays: [] };
    expect(streakStatus(s, d)).toBe('done');
    expect(streakStatus(s, addDays(d, 1))).toBe('at-risk');
    expect(streakStatus(s, addDays(d, 4))).toBe('away');
  });
});

describe('xp', () => {
  it('rewards answers, combos and perfect lessons', () => {
    const x = lessonXp({ correct: 15, total: 15, mistakes: 0, maxCombo: 15 });
    expect(x.base).toBe(6);
    expect(x.answers).toBe(5);
    expect(x.combo).toBe(3);
    expect(x.perfect).toBe(3);
    expect(x.total).toBe(17);
  });
  it('keeps a normal lesson modest: 10–17 XP, and combos cap at +3', () => {
    expect(lessonXp({ correct: 12, total: 15, mistakes: 3, maxCombo: 4 }).total).toBe(10);
    expect(lessonXp({ correct: 30, total: 30, mistakes: 0, maxCombo: 30 }).combo).toBe(3);
    expect(lessonXp({ correct: 9, total: 10, mistakes: 1, maxCombo: 9, practice: true }).total).toBe(3 + 3 + 1);
  });
  it('doubles with a boost and has no perfect bonus with mistakes', () => {
    const x = lessonXp({ correct: 5, total: 6, mistakes: 1, maxCombo: 2, boost: true });
    expect(x.perfect).toBe(0);
    expect(x.combo).toBe(0);
    expect(x.total).toBe((6 + 1) * 2);
  });
  it('levels', () => {
    expect(levelFor(0)).toEqual({ level: 1, into: 0, needed: 60 });
    expect(levelFor(60).level).toBe(2);
    expect(levelFor(179).level).toBe(2);
    expect(levelFor(180).level).toBe(3);
  });
});

describe('hearts', () => {
  const t0 = new Date(2026, 10, 21, 10, 0).getTime();
  it('refills one heart per interval', () => {
    let h = loseHeart({ hearts: MAX_HEARTS, updatedAt: t0 }, t0);
    h = loseHeart(h, t0);
    expect(h.hearts).toBe(3);
    expect(currentHearts(h, t0 + REFILL_MS + 1).hearts).toBe(4);
    expect(currentHearts(h, t0 + REFILL_MS * 5).hearts).toBe(MAX_HEARTS);
  });
  it('fully refills on a new day', () => {
    const h = { hearts: 0, updatedAt: t0 };
    expect(currentHearts(h, t0 + 20 * 3600_000).hearts).toBe(MAX_HEARTS);
  });
});

describe('srs', () => {
  it('schedules good answers later than again', () => {
    const now = new Date(2026, 10, 21, 10);
    const c = newCard(now);
    const good = review(c, 'good', now);
    const again = review(c, 'again', now);
    expect(new Date(good.due).getTime()).toBeGreaterThan(new Date(again.due).getTime());
    expect(good.reps).toBe(1);
  });
  it('lists due words, most overdue first', () => {
    const now = new Date(2026, 10, 21, 10);
    const cards = {
      a: { ...newCard(now), due: new Date(2026, 10, 20).toISOString() },
      b: { ...newCard(now), due: new Date(2026, 10, 19).toISOString() },
      c: { ...newCard(now), due: new Date(2026, 10, 25).toISOString() },
    };
    expect(dueWords(cards, now)).toEqual(['b', 'a']);
  });
});

describe('chests & dates', () => {
  it('gold chests can give cosmetics', () => {
    const r = rollChest('gold', [], () => 0.1);
    expect(r.kind).toBe('cosmetic');
  });
  it('wood chest xp', () => {
    expect(rollChest('wood', [], () => 0.2)).toMatchObject({ kind: 'xp' });
  });
  it('date helpers', () => {
    expect(daysBetween('2026-11-21', '2026-11-24')).toBe(3);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(weekId(new Date(2026, 10, 21))).toMatch(/^2026-W\d\d$/);
  });
});

import { addSession, allDone, emptyStats, questProgress, questsFor } from './quests';
describe('daily quests', () => {
  it('are stable for a day, start with the XP goal, and never repeat a kind', () => {
    const a = questsFor('2026-11-21', 30);
    expect(questsFor('2026-11-21', 30)).toEqual(a);
    expect(a[0]).toMatchObject({ kind: 'xp', target: 30 });
    expect(new Set(a.map((q) => q.kind)).size).toBe(3);
  });
  it('track progress across sessions and reset on a new day', () => {
    const qs = questsFor('2026-11-21', 10);
    let st = emptyStats('2026-11-21');
    for (let i = 0; i < 3; i++) st = addSession(st, '2026-11-21', { xp: 15, perfect: true, maxCombo: 9 });
    expect(allDone(qs, st)).toBe(true);
    expect(questProgress(qs[0], st)).toBe(10);
    const next = addSession(st, '2026-11-22', { xp: 5, perfect: false, maxCombo: 1 });
    expect(next).toMatchObject({ day: '2026-11-22', xp: 5, lessons: 1, perfects: 0 });
  });
});

describe('English answers: every natural translation counts', () => {
  const en = (given: string, acc: string[]) => checkAnswer(given, acc, { lang: 'en' }).ok;
  it('the dummy "it" is optional', () => {
    expect(en('costs one euro', ['It costs one euro.', 'It costs a euro.'])).toBe(true);
    expect(en('Costs a euro', ['It costs one euro.'])).toBe(true);
  });
  it('contractions, a/an/one, UK/US spelling, digits', () => {
    expect(en("It's raining today", ['It is raining today.'])).toBe(true);
    expect(en('I do not have a brother', ["I don't have a brother."])).toBe(true);
    expect(en('I am going to the center', ["I'm going to the centre."])).toBe(true);
    expect(en('a coffee, please', ['One coffee, please.'])).toBe(true);
    expect(en('It costs 2 euros', ['It costs two euros.'])).toBe(true);
    expect(en('That is my mom', ['This is my mum.'])).toBe(true);
  });
  it('still rejects a different meaning', () => {
    expect(en('It costs two euros', ['It costs one euro.'])).toBe(false);
    expect(en('one', ['two'])).toBe(false);
    expect(en('is my mum', ['This is my mum.'])).toBe(false);
    expect(en('is raining today', ['It is raining today.'])).toBe(false);
    expect(en('I have a brother', ["I don't have a brother."])).toBe(false);
  });
  it('tiles in English use the same rules', () => {
    expect(checkTiles(['costs', 'one', 'euro'], ['It costs one euro.'], 'en').ok).toBe(true);
  });
});
