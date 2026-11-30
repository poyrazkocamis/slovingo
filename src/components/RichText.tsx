import type { ReactNode } from 'react';
import { GlossText } from './Gloss';

/**
 * Guidebook text: **highlight** marks the part that matters (an ending, a key word);
 * {slovenian|english} becomes a tappable word (see GlossText).
 */
export function RichText({ text, hl }: { text: string; hl?: string }) {
  const parts: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*/g;
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) parts.push(<GlossText key={i++} text={text.slice(last, m.index)} />);
    parts.push(
      <b key={i++} className={hl}>
        {m[1]}
      </b>,
    );
    last = m.index! + m[0].length;
  }
  if (last < text.length) parts.push(<GlossText key={i++} text={text.slice(last)} />);
  return <>{parts}</>;
}
