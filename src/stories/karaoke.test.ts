import { describe, expect, it } from 'vitest';
import { evenTimings, FRAME, karaokeWords, pauses, wordAt, wordTimings } from './karaoke';
import { STORIES, MOODS, type StoryBeat } from '../content/stories';
import { COVER_IDS, hasCover } from '../components/StoryCover';
import lipsync from '../content/lipsync.json';
import { clipFile } from '../lib/clips';
import { CAST } from '../characters/names';

const TRACKS = lipsync as Record<string, string>;

describe('karaoke words', () => {
  it('splits on whitespace and keeps punctuation on its word', () => {
    expect(karaokeWords('Ni problema. Gremo v kino!')).toEqual(['Ni', 'problema.', 'Gremo', 'v', 'kino!']);
    expect(karaokeWords('  ')).toEqual([]);
  });
});

describe('even timings', () => {
  it('covers the span in order, longer words get more time', () => {
    const t = evenTimings(['v', 'problema'], 0, 2);
    expect(t[0].start).toBe(0);
    expect(t[1].end).toBeCloseTo(2);
    expect(t[0].end).toBe(t[1].start);
    expect(t[1].end - t[1].start).toBeGreaterThan(t[0].end - t[0].start);
  });
  it('without a track spreads words over the clip duration', () => {
    const t = wordTimings('Dober dan!', null, 1.2);
    expect(t).toHaveLength(2);
    expect(t[0].start).toBeGreaterThan(0);
    expect(t[1].end).toBeLessThanOrEqual(1.2);
  });
  it('without a track or a duration there is nothing to time (no audio: nothing breaks)', () => {
    expect(wordTimings('Dober dan!', null, null)).toEqual([]);
    expect(wordTimings('Dober dan!', '', NaN)).toEqual([]);
    expect(wordTimings('Dober dan!', '0000', 0)).toEqual([]);
    expect(wordTimings('', '0120', 1)).toEqual([]);
  });
});

describe('lip-sync timings', () => {
  // "Ni problema." … long breath … "Gremo v kino!"
  const track = '000001222220122111111111000000000000000000000000000112222222222100221111000000000000000000000000';
  const times = wordTimings('Ni problema. Gremo v kino!', track, 4);

  it('finds the pauses inside the voiced span only', () => {
    const p = pauses(track);
    expect(p.length).toBeGreaterThanOrEqual(1);
    expect(p[0][0]).toBeCloseTo(24 * FRAME);
    expect(p[0][1]).toBeCloseTo(51 * FRAME);
    // trailing silence is not a pause
    expect(p.every(([, e]) => e <= 72 * FRAME)).toBe(true);
  });
  it('starts at the first sound and ends at the last', () => {
    expect(times[0].start).toBeCloseTo(5 * FRAME);
    expect(times[times.length - 1].end).toBeCloseTo(72 * FRAME);
  });
  it('snaps the sentence break to the breath', () => {
    expect(times[1].end).toBeCloseTo(24 * FRAME);
    expect(times[2].start).toBeCloseTo(51 * FRAME);
  });
  it('stays ordered with no empty words', () => {
    for (let i = 0; i < times.length; i++) {
      expect(times[i].end).toBeGreaterThan(times[i].start);
      if (i) expect(times[i].start).toBeGreaterThanOrEqual(times[i - 1].end);
    }
  });
  it('wordAt walks through the line', () => {
    expect(wordAt(times, 0)).toBe(-1);
    expect(wordAt(times, times[0].start + 0.01)).toBe(0);
    expect(wordAt(times, 1.5)).toBe(1); // in the breath, "problema." stays lit
    expect(wordAt(times, times[2].start + 0.01)).toBe(2);
    expect(wordAt(times, 3.5)).toBe(5);
    expect(wordAt([], 1)).toBe(-1);
  });
  it('a silent track falls back to the duration', () => {
    expect(wordTimings('Dober dan!', '0000000', 1)).toHaveLength(2);
  });
});

/** Beats a cast member says out loud (they get a head avatar). */
const spoken = (b: StoryBeat) => (b.t === 'line' || b.t === 'gap' || b.t === 'chunk' || b.t === 'missing' || b.t === 'hear') && b.who in CAST;

describe('story data: moods and covers', () => {
  it('every line a cast member says has a valid mood', () => {
    for (const st of STORIES)
      for (const b of st.beats)
        if (spoken(b)) expect(MOODS, `${st.id}: ${'sl' in b ? b.sl : ''}`).toContain((b as { mood?: string }).mood);
  });
  it('any mood given anywhere is a known one', () => {
    for (const st of STORIES) for (const b of st.beats) if ('mood' in b && b.mood !== undefined) expect(MOODS).toContain(b.mood);
  });
  it('every story mixes expressions (not all neutral)', () => {
    for (const st of STORIES) {
      const moods = new Set(st.beats.filter(spoken).map((b) => (b as { mood?: string }).mood));
      expect(moods.size, st.id).toBeGreaterThanOrEqual(2);
    }
  });
  it('every story has its own cover, and no cover is orphaned', () => {
    expect(STORIES).toHaveLength(17);
    for (const st of STORIES) expect(hasCover(st.id), st.id).toBe(true);
    expect(new Set(COVER_IDS)).toEqual(new Set(STORIES.map((s) => s.id)));
  });
  it('every spoken line with a clip gets word timings from its lip-sync track', () => {
    let timed = 0;
    for (const st of STORIES)
      for (const b of st.beats) {
        if (!spoken(b) || !('sl' in b)) continue;
        const file = clipFile(b.sl, b.who as never);
        if (!file || !TRACKS[file]) continue;
        const t = wordTimings(b.sl, TRACKS[file], null);
        expect(t, b.sl).toHaveLength(karaokeWords(b.sl).length);
        timed++;
      }
    expect(timed).toBeGreaterThan(40);
  });
});
