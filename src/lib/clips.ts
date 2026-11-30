/**
 * Which texts have a pre-rendered voice clip (public/audio, listed in content/audio.json).
 * Pure lookup with no audio playback, so the lesson builder can use it in tests too.
 */
import manifest from '../content/audio.json';
import { audioKey, type VoiceId } from './voices';

const CLIPS = manifest as Record<string, string>;

/** Clip file for text, preferring the requested voice, then the narrator (also without trailing punctuation). */
export function clipFile(text: string, voice: VoiceId = 'narrator'): string | undefined {
  return CLIPS[audioKey(voice, text)] ?? CLIPS[audioKey('narrator', text)] ?? CLIPS[audioKey('narrator', text.replace(/[.!?,]+$/, ''))];
}

export const hasClip = (text: string, voice?: VoiceId) => !!clipFile(text, voice);
export const clipCount = () => Object.keys(CLIPS).length;
