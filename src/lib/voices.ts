/**
 * Who speaks what. Two Slovenian neural voices (Petra ♀, Rok ♂) are shaped per character
 * with pitch/rate so every cast member sounds distinct. Used by scripts/gen-audio.ts at
 * authoring time and by the runtime to look up the right clip.
 */
import type { CastId } from '../characters/names.ts';

/** `zlatko` speaks Slovenian; `zlatko_en` is the same character hosting the podcast in English. */
export type VoiceId = 'narrator' | CastId | 'zlatko' | 'zlatko_en';

export const VOICES: Record<VoiceId, { name: string; pitch: string; rate: string; lang: string }> = {
  narrator: { name: 'sl-SI-PetraNeural', pitch: 'default', rate: '-8%', lang: 'sl-SI' },
  nika: { name: 'sl-SI-PetraNeural', pitch: '+6%', rate: '-2%', lang: 'sl-SI' },
  marta: { name: 'sl-SI-PetraNeural', pitch: '-7%', rate: '-14%', lang: 'sl-SI' },
  gregor: { name: 'sl-SI-RokNeural', pitch: 'default', rate: '-6%', lang: 'sl-SI' },
  luka: { name: 'sl-SI-RokNeural', pitch: '-9%', rate: '-4%', lang: 'sl-SI' },
  zlatko: { name: 'sl-SI-RokNeural', pitch: '+12%', rate: '-6%', lang: 'sl-SI' },
  zlatko_en: { name: 'en-US-AndrewNeural', pitch: '+8%', rate: '+2%', lang: 'en-US' },
};

/** Case/space-insensitive key; punctuation is kept because it changes intonation. */
export const normText = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();
export const audioKey = (voice: VoiceId, text: string) => `${voice}|${normText(text)}`;
