import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { canSay, say } from '../lib/speech';
import s from '../lesson/Lesson.module.css';

/**
 * Mixed English + Slovenian lines. Write Slovenian bits as {slovenian|english}:
 *   "Five in a row! {Odlično|Excellent}!"
 * They render with the dotted "tap me" underline; tapping speaks the word and shows the English.
 */
const RX = /\{([^|{}]+)\|([^{}]+)\}/g;

/** The line as plain text (markup removed), e.g. for typing animations or aria labels. */
export const plainText = (text: string) => text.replace(RX, '$1');

export function GlossText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(RX)) {
    if (m.index! > last) parts.push(text.slice(last, m.index));
    last = m.index! + m[0].length;
    // punctuation right after the word stays on the same line as the word
    const punct = /^[.,!?;:]+/.exec(text.slice(last))?.[0] ?? '';
    last += punct.length;
    parts.push(
      <span key={i++} style={{ whiteSpace: 'nowrap' }}>
        <Gloss sl={m[1]} en={m[2]} />
        {punct}
      </span>,
    );
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

function Gloss({ sl, en }: { sl: string; en: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const t = setTimeout(() => document.addEventListener('pointerdown', close, { once: true }), 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener('pointerdown', close);
    };
  }, [open]);
  return (
    <span className={s.hintWrap}>
      <button
        type="button"
        className={`${s.hintWord} ${open ? s.hintOpen : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          if (canSay(sl)) say(sl);
          setOpen(!open);
        }}
      >
        {sl}
      </button>
      <AnimatePresence>
        {open && (
          <motion.span className={s.hintPop} initial={{ opacity: 0, y: -4, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
            <span className={s.hintRow}>{en}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
