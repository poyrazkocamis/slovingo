import { describe, expect, it } from 'vitest';
import { newCard, review } from './srs';
import { buildDeck, flashDone, flashKnown, flashProgress, flashXp, gradeCard, startFlash } from './flashcards';

const now = new Date('2026-12-16T10:00:00Z');
const past = new Date('2026-12-01T10:00:00Z');

describe('flash cards', () => {
  it('deck: due words first, then the weakest, capped', () => {
    const fresh = review(newCard(now), 'good', now); // due later
    const srs = { a: fresh, b: newCard(past), c: fresh, d: newCard(new Date('2026-12-10T10:00:00Z')) };
    const deck = buildDeck(srs, now, 3);
    expect(deck.slice(0, 2)).toEqual(['b', 'd']);
    expect(deck).toHaveLength(3);
    expect(new Set(deck).size).toBe(3);
  });

  it('"Again" sends a card to the back once and keeps the first grade', () => {
    let st = startFlash(['a', 'b']);
    st = gradeCard(st, 'again');
    expect(st.queue).toEqual(['b', 'a']);
    st = gradeCard(st, 'good');
    expect(flashProgress(st)).toBe(1);
    expect(flashDone(st)).toBe(false);
    st = gradeCard(st, 'again'); // second miss: not requeued again
    expect(flashDone(st)).toBe(true);
    expect(st.results).toEqual({ a: 'again', b: 'good' });
    expect(st.seen).toBe(3);
    expect(flashKnown(st)).toBe(1);
  });

  it('pays little: 1 XP per 4 known words, at most 5', () => {
    expect(flashXp(3)).toBe(0);
    expect(flashXp(8)).toBe(2);
    expect(flashXp(40)).toBe(5);
  });
});
