/**
 * Pure rules for the story question ladder (tf / chunk / missing / why / hear beats):
 * answer checking and a content check used by the tests. No React, no audio.
 */
import { LADDER_KINDS, type LadderKind, type Story, type StoryBeat } from '../content/stories';
import { editDistance, stripDiacritics } from '../lib/answer';
import { VOCAB_BY_ID } from '../content/vocab';

type Beat<K extends StoryBeat['t']> = Extract<StoryBeat, { t: K }>;

const bare = (w: string) => stripDiacritics(w.toLowerCase()).replace(/[.,!?;:"“”„]/g, '');

/** The words of a heard line, as tiles: punctuation dropped, original case kept. */
export function hearWords(sl: string): string[] {
  return sl
    .replace(/[.,!?;:"“”„]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Every tile for a "hear" beat: the line's words plus the decoys. */
export const hearTiles = (b: Beat<'hear'>) => [...hearWords(b.sl), ...b.extra];

/** Built word order matches the line (case and punctuation don't matter; accents do, tiles are exact). */
export function checkHear(b: Beat<'hear'>, built: string[]): boolean {
  const want = hearWords(b.sl).map((w) => w.toLowerCase());
  return built.length === want.length && built.every((w, i) => w.toLowerCase().replace(/[.,!?]/g, '') === want[i]);
}

export const checkTf = (b: Beat<'tf'>, said: boolean) => said === b.answer;

export const checkChunk = (b: Beat<'chunk'>, picked: string) => picked === b.answer;

/** The line around the missing phrase. */
export function missingParts(b: Beat<'missing'>): { before: string; after: string } {
  const at = b.sl.indexOf(b.phrase);
  return { before: b.sl.slice(0, at), after: b.sl.slice(at + b.phrase.length) };
}
export const missingOptions = (b: Beat<'missing'>) => [b.phrase, b.typo, ...b.wrong];
export const checkMissing = (b: Beat<'missing'>, picked: string) => picked === b.phrase;

export const checkWhy = (b: Beat<'why'>, picked: string) => picked === b.options[0];

export const isLadder = (b: StoryBeat): b is Extract<StoryBeat, { t: LadderKind }> => (LADDER_KINDS as readonly string[]).includes(b.t);

/** Which ladder kinds a story uses. */
export const ladderKinds = (s: Story) => new Set(s.beats.filter(isLadder).map((b) => b.t));

/** Content problems in a story's ladder beats (empty = fine). Used by the tests. */
export function ladderProblems(s: Story): string[] {
  const out: string[] = [];
  const p = (m: string) => out.push(`${s.id}: ${m}`);
  const ladder = s.beats.filter(isLadder);
  if (ladder.length < 2 || ladder.length > 4) p(`has ${ladder.length} ladder beats (want 2–4)`);
  if (ladderKinds(s).size < 2) p('uses fewer than two ladder kinds');
  for (const w of s.words) if (!VOCAB_BY_ID[w]) p(`unknown word ${w}`);
  for (const b of s.beats) {
    if (b.t === 'pairs') for (const w of b.words) if (!VOCAB_BY_ID[w]) p(`pairs: unknown word ${w}`);
    if (b.t === 'tf' && !b.statement.trim()) p('tf without a statement');
    if (b.t === 'chunk') {
      if (b.chunks.length < 3) p(`chunk "${b.sl}" has fewer than 3 chunks`);
      if (!b.chunks.includes(b.answer) || !b.answer) p(`chunk "${b.sl}": answer is not one of its chunks`);
      if (new Set(b.chunks).size !== b.chunks.length) p(`chunk "${b.sl}": repeated chunk`);
      if (b.chunks.join(' ') !== b.sl) p(`chunk "${b.sl}": chunks don't rebuild the line`);
    }
    if (b.t === 'missing') {
      if (!b.sl.includes(b.phrase)) p(`missing: "${b.phrase}" is not in "${b.sl}"`);
      const d = editDistance(bare(b.phrase), bare(b.typo));
      if (d < 1 || d > 2) p(`missing "${b.sl}": typo "${b.typo}" is ${d} letters off (want 1–2)`);
      const opts = missingOptions(b);
      if (new Set(opts).size !== opts.length || opts.length < 3) p(`missing "${b.sl}": options must be 3+ distinct`);
    }
    if (b.t === 'why') {
      if (b.options.length < 3 || new Set(b.options).size !== b.options.length) p(`why "${b.q}": needs 3+ distinct options`);
    }
    if (b.t === 'hear') {
      const words = hearWords(b.sl);
      if (words.length < 3) p(`hear "${b.sl}" has fewer than 3 words`);
      if (b.extra.length < 1) p(`hear "${b.sl}" has no decoy tiles`);
      const low = new Set(words.map((w) => w.toLowerCase()));
      for (const x of b.extra) if (low.has(x.toLowerCase())) p(`hear "${b.sl}": decoy "${x}" is in the line`);
      if (!checkHear(b, words)) p(`hear "${b.sl}": its own words don't check`);
    }
  }
  return out;
}
