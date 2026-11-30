import { useEffect, useState } from 'react';
import { isSpeaking, mouthFor, onSpeech, type VoiceId } from '../lib/speech';

/**
 * Live mouth openness for a character's voice: 0 closed / 1 half / 2 open while that voice is speaking,
 * null otherwise. Runs a rAF loop only while its own voice is talking.
 */
export function useMouth(voiceOrVoices: VoiceId | VoiceId[], active: boolean): 0 | 1 | 2 | null {
  const list = Array.isArray(voiceOrVoices) ? voiceOrVoices : [voiceOrVoices];
  const voiceKey = list.join(',');
  const [level, setLevel] = useState<0 | 1 | 2 | null>(null);
  useEffect(() => {
    if (!active) {
      setLevel(null);
      return;
    }
    let raf = 0;
    const tick = () => {
      const m = list.map(mouthFor).find((x) => x !== null) ?? null;
      setLevel((prev) => (prev === m ? prev : m));
      if (m !== null) raf = requestAnimationFrame(tick);
    };
    const check = () => {
      cancelAnimationFrame(raf);
      if (list.some(isSpeaking)) tick();
      else setLevel(null);
    };
    check();
    const off = onSpeech(check);
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
      // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceKey, active]);
  return level;
}
