/**
 * Tap-for-meaning hints: splits a Slovenian prompt into spans and attaches English meanings from the
 * vocabulary. Multi-word phrases ("dober dan", "ime mi je") win over single words (longest match first).
 */
import { VOCAB } from '../content/vocab';
import { normalize } from '../lib/answer';

export interface HintSpan {
  text: string; // exactly as in the prompt (incl. trailing spaces/punctuation)
  hint?: { sl: string; meanings: string[] };
}

const key = (s: string) => normalize(s).replace(/[.,!?¿¡:;"“”]/g, '').trim();

let index: Map<string, { sl: string; meanings: string[] }> | null = null;
let maxWords = 1;
function getIndex() {
  if (index) return index;
  index = new Map();
  for (const w of VOCAB) {
    for (const form of [w.sl, ...(w.slAlts ?? [])]) {
      const k = key(form);
      if (!k) continue;
      const prev = index.get(k);
      const meanings = [w.en, ...(w.enAlts ?? [])];
      // same form taught twice (e.g. formal/informal) → merge meanings
      index.set(k, { sl: form, meanings: prev ? Array.from(new Set([...prev.meanings, ...meanings])) : meanings });
      maxWords = Math.max(maxWords, k.split(' ').length);
    }
  }
  return index;
}

export function hintSpans(text: string): HintSpan[] {
  const idx = getIndex();
  // tokens keep their trailing whitespace/punctuation so the sentence renders unchanged
  const tokens = text.match(/[^\s]+\s*/g) ?? [];
  const out: HintSpan[] = [];
  let i = 0;
  while (i < tokens.length) {
    let matched = false;
    for (let n = Math.min(maxWords, tokens.length - i); n >= 1; n--) {
      const chunk = tokens.slice(i, i + n).join('');
      const hit = idx.get(key(chunk));
      if (hit) {
        out.push({ text: chunk, hint: hit });
        i += n;
        matched = true;
        break;
      }
    }
    if (!matched) out.push({ text: tokens[i++] });
  }
  return out;
}
