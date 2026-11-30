import { useEffect, useState } from 'react';
import { onSpeech, speakingVoice, type VoiceId } from '../lib/speech';

/** Re-renders whenever someone starts or stops talking; returns who is talking. */
export function useSpeakingVoice(): VoiceId | null {
  const [v, setV] = useState<VoiceId | null>(speakingVoice());
  useEffect(() => onSpeech(() => setV(speakingVoice())), []);
  return v;
}
