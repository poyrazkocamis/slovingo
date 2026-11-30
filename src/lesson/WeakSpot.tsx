/**
 * Weak spot practice: the intro card (Zlatko with the concept and one example, the key word marked, a speaker),
 * plus the small flat art used on the Practice cards (Daily refresh calendar, Weak spot meter).
 * Light screens, Soča turquoise; the fading word is shown in ember, like the "due" bars in the word list.
 */
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { Zlatko } from '../characters/Zlatko';
import { Button } from '../components/ui/Button';
import { BookIcon } from '../components/icons';
import { useGame } from '../store/game';
import { sfx } from '../lib/sound';
import { canSay, say } from '../lib/speech';
import { SpeakButton } from './exercises';
import { WEAK_LEN } from '../engine/build';
import type { Tip } from '../content/types';
import s from './WeakSpot.module.css';

/** Four strength bars, the first one lit in ember: "this is fading". Card art and the intro kicker. */
export function WeakGlyph({ size = 24, lit = 1 }: { size?: number; lit?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={2 + i * 5.4} y={16 - i * 4} width="4" height={6 + i * 4} rx="2" fill={i < lit ? 'var(--ember)' : 'currentColor'} opacity={i < lit ? 1 : 0.35} />
      ))}
    </svg>
  );
}

/** Practice card art: a tip page with a short strength meter, its first bar in ember. */
export function WeakArt() {
  return (
    <svg width="74" height="74" viewBox="0 0 74 74" aria-hidden>
      <rect x="15" y="12" width="44" height="54" rx="7" fill="var(--soca-shadow)" />
      <rect x="15" y="9" width="44" height="52" rx="7" fill="#fff" />
      <rect x="15" y="9" width="44" height="14" rx="7" fill="var(--soca)" />
      <rect x="15" y="16" width="44" height="7" fill="var(--soca)" />
      <rect x="22" y="14" width="22" height="5" rx="2.5" fill="var(--soca-light)" />
      <rect x="22" y="29" width="30" height="4" rx="2" fill="var(--line)" />
      <rect x="22" y="36" width="22" height="4" rx="2" fill="var(--line)" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={23 + i * 8} y={54 - (6 + i * 3)} width="5.5" height={6 + i * 3} rx="2.5" fill={i === 0 ? 'var(--ember)' : 'var(--line-strong)'} />
      ))}
    </svg>
  );
}

/** Practice card art: a tear-off calendar page with a turning arrow (a new set every day). */
export function RefreshArt({ day }: { day: number }) {
  return (
    <svg width="74" height="74" viewBox="0 0 74 74" aria-hidden>
      <rect x="13" y="15" width="48" height="50" rx="8" fill="var(--alpine-shadow)" />
      <rect x="13" y="12" width="48" height="50" rx="8" fill="#fff" />
      <path d="M13 20a8 8 0 0 1 8-8h32a8 8 0 0 1 8 8v6H13z" fill="var(--alpine)" />
      <rect x="23" y="7" width="6" height="11" rx="3" fill="var(--ink)" />
      <rect x="45" y="7" width="6" height="11" rx="3" fill="var(--ink)" />
      <text x="37" y="52" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="21" fill="var(--ink)">
        {day}
      </text>
      <circle cx="58" cy="57" r="11" fill="var(--gold)" />
      <path d="M52.5 57 a5.5 5.5 0 1 1 2.2 4.4" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M51 53.6 l1.6 4 l3.8 -1.6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The example sentence with its key word marked. */
function Example({ sl, keyAt }: { sl: string; keyAt: [number, number] | null }) {
  if (!keyAt) return <>{sl}</>;
  return (
    <>
      {sl.slice(0, keyAt[0])}
      <mark className={s.key}>{sl.slice(keyAt[0], keyAt[1])}</mark>
      {sl.slice(keyAt[1])}
    </>
  );
}

export function WeakSpotIntro({ tip, example, strength, onStart, onLater }: { tip: Tip; example: { sl: string; en: string; key: [number, number] | null }; strength: number; onStart: () => void; onLater: () => void }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  useEffect(() => {
    const t = setTimeout(() => {
      sfx.whoosh();
    }, 150);
    const t2 = setTimeout(() => canSay(example.sl) && say(example.sl), 900);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, [example.sl]);
  const bars = Math.max(1, Math.min(4, Math.round(strength * 4)));
  return (
    <div className={s.screen}>
      <div className={s.top}>
        <p className={s.kicker}>
          <span className={s.kickerMark}>
            <WeakGlyph size={16} />
          </span>
          Your weak spot
        </p>
        <div className={s.hero}>
          <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.05 }}>
            <Zlatko state="talking" size={128} cosmetic={cosmetic} />
          </motion.div>
          <motion.div className={s.bubble} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 360, damping: 18, delay: 0.25 }}>
            Let's strengthen the grammar that's fading!
          </motion.div>
        </div>

        <motion.div className={s.card} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.4 }}>
          <div className={s.cardHead}>
            <BookIcon size={20} />
            <span>{tip.title}</span>
          </div>
          <div className={s.cardBody}>
            <SpeakButton text={example.sl} />
            <div className={s.sentence}>
              <p className={s.sl} lang="sl">
                <Example sl={example.sl} keyAt={example.key} />
              </p>
              <p className={s.en}>{example.en}</p>
            </div>
          </div>
          <div className={s.meter} aria-label={`Memory strength ${bars} of 4`}>
            <span className={s.meterBars}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} style={{ height: 6 + i * 4, background: i < bars ? 'var(--ember)' : 'var(--line)' }} />
              ))}
            </span>
            Memory strength · {WEAK_LEN} exercises
          </div>
        </motion.div>
      </div>
      <div className={s.actions}>
        <Button block variant="sea" onClick={onStart}>
          Start practice
        </Button>
        <button
          className={s.later}
          onClick={() => {
            sfx.tap();
            onLater();
          }}
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}
