import type { ExerciseSpec, Lesson, Unit } from './types.ts';
import { VOCAB_BY_ID } from './vocab.ts';

/**
 * Duolingo-style unit review: a generated lesson at the end of each unit that revisits the whole unit,
 * shifted toward production (build, type, dictation) instead of recognition. No new words.
 */
export function unitReview(unit: Unit): Lesson {
  const lessons = unit.lessons;
  const words = lessons.flatMap((l) => l.newWords).filter((id) => VOCAB_BY_ID[id]);
  const sentences: string[] = [];
  for (const l of lessons) for (const e of l.exercises) if ('sentence' in e && e.sentence && !sentences.includes(e.sentence)) sentences.push(e.sentence);

  // spread picks evenly across the unit so every lesson is represented
  const spread = <T,>(arr: T[], n: number, offset = 0): T[] => {
    if (arr.length <= n) return arr;
    return Array.from({ length: n }, (_, i) => arr[Math.floor(((i + offset / n) * arr.length) / n) % arr.length]);
  };
  const matchable = words.filter((id) => VOCAB_BY_ID[id].sl.toLowerCase() !== VOCAB_BY_ID[id].en.toLowerCase());
  const [m1, m2] = [spread(matchable, 4), spread(matchable, 4, 0.5)];
  const pics = words.filter((id) => VOCAB_BY_ID[id].pic);
  const ws = spread(words, 6, 0.3);
  const ss = spread(sentences, 5);

  const specs: ExerciseSpec[] = [];
  if (m1.length === 4) specs.push({ type: 'match', words: m1 });
  if (pics.length) specs.push({ type: 'pick', word: spread(pics, 1, 0.7)[0] });
  if (ws[0]) specs.push({ type: 'meaning', word: ws[0] });
  if (ss[0]) specs.push({ type: 'tiles', sentence: ss[0], dir: 'en-sl' });
  if (ss[1]) specs.push({ type: 'hearTiles', sentence: ss[1] });
  if (ws[1]) specs.push({ type: 'type', word: ws[1], dir: 'en-sl' });
  if (ss[2]) specs.push({ type: 'tiles', sentence: ss[2], dir: 'en-sl' });
  if (ws[2]) specs.push({ type: 'dictation', word: ws[2] });
  if (ws[3]) specs.push({ type: 'listen', word: ws[3] });
  if (ss[3]) specs.push({ type: 'type', sentence: ss[3], dir: 'sl-en' });
  if (ws[4]) specs.push({ type: 'type', word: ws[4], dir: 'en-sl' });
  if (m2.length === 4 && m2.join() !== m1.join()) specs.push({ type: 'match', words: m2 });
  if (ss[4]) specs.push({ type: 'hearTiles', sentence: ss[4] });

  return {
    id: `${unit.id}-review`,
    title: 'Unit review',
    subtitle: `Everything from “${unit.title}”`,
    newWords: [],
    exercises: specs,
    review: true,
  };
}
