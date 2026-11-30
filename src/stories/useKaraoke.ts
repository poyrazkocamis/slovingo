import { useEffect, useRef, useState } from 'react';
import { lipsyncTrack, onSpeech, speechClock, type VoiceId } from '../lib/speech';
import { wordAt, wordTimings, type WordTime } from './karaoke';

/**
 * The word of `text` being spoken right now, while `voice` says exactly this text: an index into
 * karaokeWords(text). null when this line isn't playing (no highlight, the line reads normally).
 * Runs a rAF loop only while its own line plays.
 */
export function useKaraoke(text: string, voice: VoiceId): number | null {
  const [word, setWord] = useState<number | null>(null);
  const timing = useRef<{ key: string; times: WordTime[] } | null>(null);
  useEffect(() => {
    let raf = 0;
    const mine = () => {
      const c = speechClock();
      return c && c.text === text && c.voice === voice ? c : null;
    };
    const tick = () => {
      const c = mine();
      if (!c) return setWord(null);
      const key = `${c.file}|${c.duration ?? ''}`;
      if (timing.current?.key !== key) timing.current = { key, times: wordTimings(text, lipsyncTrack(c.file), c.duration) };
      const times = timing.current.times;
      // no timing yet (clip duration still loading): everything waits greyed, then lights up
      const i = times.length ? wordAt(times, c.t) : -1;
      setWord((prev) => (prev === i ? prev : i));
      raf = requestAnimationFrame(tick);
    };
    const check = () => {
      cancelAnimationFrame(raf);
      if (mine()) tick();
      else setWord(null);
    };
    check();
    const off = onSpeech(check);
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, [text, voice]);
  return word;
}
