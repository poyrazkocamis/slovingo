/**
 * Flash cards: flip a card, say how well you knew it, and FSRS schedules the word from that.
 * Pure deck logic (no React) so it is easy to test.
 *  - The deck is your learned words: due ones first (most overdue first), then the weakest, up to FLASH_DECK.
 *  - "Again" sends the card to the back of the deck once, so a missed word comes round a second time.
 *  - The first grade a word gets is what FSRS hears (a second look after "Again" doesn't wipe the miss).
 */
import { dueWords, weakestWords, type SrsCard } from './srs';

export const FLASH_DECK = 20;
export const FLASH_MIN_WORDS = 4;

export type FlashGrade = 'again' | 'hard' | 'good';
export type FlashDirection = 'sl-en' | 'en-sl';

export interface FlashState {
  queue: string[]; // cards still to show; queue[0] is on screen
  total: number; // cards in the deck at the start
  results: Record<string, FlashGrade>; // first grade per word
  requeued: string[]; // words already sent to the back once
  seen: number; // cards graded so far (repeats included)
}

export function buildDeck(srs: Record<string, SrsCard>, now: Date, size = FLASH_DECK): string[] {
  const due = dueWords(srs, now);
  const weak = weakestWords(srs, Object.keys(srs).length).filter((id) => !due.includes(id));
  return [...due, ...weak].slice(0, size);
}

export const startFlash = (deck: string[]): FlashState => ({ queue: [...deck], total: deck.length, results: {}, requeued: [], seen: 0 });

export function gradeCard(st: FlashState, grade: FlashGrade): FlashState {
  const [id, ...rest] = st.queue;
  if (!id) return st;
  const results = id in st.results ? st.results : { ...st.results, [id]: grade };
  const again = grade === 'again' && !st.requeued.includes(id);
  return {
    queue: again ? [...rest, id] : rest,
    total: st.total,
    results,
    requeued: again ? [...st.requeued, id] : st.requeued,
    seen: st.seen + 1,
  };
}

export const flashDone = (st: FlashState) => st.queue.length === 0;

/** Progress 0..1: unique words graded over the deck (a requeued card doesn't move the bar backwards). */
export const flashProgress = (st: FlashState) => (st.total ? Object.keys(st.results).length / st.total : 1);

/** Words known on the first look (Good or Hard). */
export const flashKnown = (st: FlashState) => Object.values(st.results).filter((g) => g !== 'again').length;

/** Self-graded, so it pays little: 1 XP per 4 words known, at most 5. */
export const flashXp = (known: number) => Math.min(5, Math.floor(known / 4));
