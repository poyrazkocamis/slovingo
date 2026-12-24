import { describe, expect, it } from 'vitest';
import { SITUATIONS } from '../content/phrasebook';
import { SENTENCE_BY_ID } from '../content/sentences';
import { clipFile } from './clips';
import { searchPhrases } from './phrases';

describe('phrasebook', () => {
  it('uses only course sentences, each with a recorded clip, never twice in one situation', () => {
    for (const s of SITUATIONS) {
      const ids = [...s.say, ...(s.hear ?? [])];
      expect(new Set(ids).size, s.id).toBe(ids.length);
      for (const id of ids) {
        expect(SENTENCE_BY_ID[id], `${s.id}: ${id}`).toBeDefined();
        expect(clipFile(SENTENCE_BY_ID[id].sl, 'narrator'), id).toBeTruthy();
      }
    }
  });
  it('finds things in both languages, with or without accents', () => {
    expect(searchPhrases('ticket').map((p) => p.sl)).toContain('Eno vozovnico, prosim.');
    expect(searchPhrases('zivjo')[0].sl.toLowerCase()).toContain('živjo');
    expect(searchPhrases('coffee')[0]).toMatchObject({ kind: 'word', sl: 'kava' });
    expect(searchPhrases('head hurts').map((p) => p.sl)).toContain('Boli me glava.');
    expect(searchPhrases('  ')).toEqual([]);
    expect(searchPhrases('xyzzy')).toEqual([]);
  });
});
