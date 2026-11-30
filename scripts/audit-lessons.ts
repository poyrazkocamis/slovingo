import { UNITS } from '../src/content/units.ts';
import { SENTENCE_BY_ID } from '../src/content/sentences.ts';
for (const u of UNITS) for (const l of u.lessons) {
  if (l.review) continue;
  const uses: Record<string, number> = {}; const first: Record<string, number> = {}; const taught: Record<string, number> = {};
  l.exercises.forEach((e: any, i: number) => {
    let ws: string[] = [];
    if (e.type === 'teach') { taught[e.word] = i; return; }
    if (e.word) ws.push(e.word);
    if (e.words) ws.push(...e.words);
    if (e.sentence) ws.push(...(SENTENCE_BY_ID[e.sentence]?.words ?? []));
    for (const w of new Set(ws)) { uses[w] = (uses[w] ?? 0) + 1; if (first[w] === undefined) first[w] = i; }
  });
  const rows = l.newWords.map((w) => `${w}:${taught[w] === undefined ? 'NOTEACH' : taught[w] > (first[w] ?? 99) ? 'LATE' : 't'}x${uses[w] ?? 0}`);
  console.log(l.id, l.newWords.length, 'new,', l.exercises.length, 'ex |', rows.join(' '));
}
