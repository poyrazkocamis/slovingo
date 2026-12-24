import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { SITUATIONS, type Situation } from '../content/phrasebook';
import { SENTENCE_BY_ID } from '../content/sentences';
import { PHRASE_COUNT, searchPhrases, type Phrase } from '../lib/phrases';
import { unitPalette } from '../content/unitColors';
import { Pic } from '../components/Pic';
import { Button } from '../components/ui/Button';
import { ArrowLeftIcon, CloseIcon } from '../components/icons';
import { Zlatko } from '../characters/Zlatko';
import { SpeakButton } from '../lesson/exercises';
import { useGame } from '../store/game';
import { hasAudio, say, stopSpeech } from '../lib/speech';
import { sfx } from '../lib/sound';
import { navigate } from '../lib/router';
import s from './Phrasebook.module.css';

const toPhrase = (id: string): Phrase => ({ id, sl: SENTENCE_BY_ID[id].sl, en: SENTENCE_BY_ID[id].en, kind: 'sentence' });

/** The pocket phrasebook: pick where you are (or search), tap a sentence, and play it or show it on a full screen. */
export default function Phrasebook({ situation }: { situation?: string }) {
  const [q, setQ] = useState('');
  const [shown, setShown] = useState<Phrase | null>(null);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const found = useMemo(() => searchPhrases(q), [q]);
  const open = SITUATIONS.find((x) => x.id === situation);
  useEffect(() => stopSpeech, []);

  return (
    <div className="screen">
      <div className={s.top}>
        <button
          className={s.back}
          aria-label="Back"
          onClick={() => {
            sfx.tap();
            navigate(open ? '/phrases' : '/practice');
          }}
        >
          <ArrowLeftIcon size={26} color="var(--ink-soft)" />
        </button>
        <h1 className={s.topTitle}>{open ? open.title : 'Phrasebook'}</h1>
        <span className={s.back} aria-hidden />
      </div>

      <div className={`scroll ${s.scroll}`} key={open?.id ?? 'all'}>
        {open ? (
          <SituationPage situation={open} onShow={setShown} />
        ) : (
          <>
            <div className={s.search}>
              <input className={s.input} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} placeholder="Search English or Slovenian" aria-label="Search the phrasebook" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
              {q && (
                <button className={s.clear} aria-label="Clear search" onClick={() => setQ('')}>
                  <CloseIcon size={16} />
                </button>
              )}
            </div>
            {q.trim() ? (
              found.length ? (
                <div className={s.list}>
                  {found.map((p) => (
                    <PhraseRow key={p.id} phrase={p} onShow={setShown} />
                  ))}
                </div>
              ) : (
                <div className={s.none}>
                  <Zlatko state="sad" size={120} cosmetic={cosmetic} />
                  <p>
                    <b>Nothing for “{q.trim()}”.</b> Try one simple word, like bus or bread.
                  </p>
                </div>
              )
            ) : (
              <>
                <h2 className={s.section}>Where are you?</h2>
                <div className={s.grid}>
                  {SITUATIONS.map((x, i) => {
                    const { base, shadow, ink } = unitPalette(x.color);
                    return (
                      <motion.button key={x.id} className={s.tile} style={{ background: base, color: ink, boxShadow: `0 5px 0 ${shadow}` }} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} whileTap={{ y: 4 }} transition={{ delay: i * 0.025, type: 'spring', stiffness: 420, damping: 28 }} onClick={() => (sfx.tap(), navigate(`/phrases/${x.id}`))}>
                        <span className={s.tileArt}>{x.pic === 'sos' ? <SosArt /> : <Pic id={x.pic} size={58} />}</span>
                        <span className={s.tileName}>{x.title}</span>
                      </motion.button>
                    );
                  })}
                </div>
                <p className={s.foot}>{PHRASE_COUNT} words and sentences, also without internet.</p>
              </>
            )}
          </>
        )}
      </div>

      <AnimatePresence>{shown && <ShowCard phrase={shown} onClose={() => setShown(null)} />}</AnimatePresence>
    </div>
  );
}

function SituationPage({ situation: x, onShow }: { situation: Situation; onShow: (p: Phrase) => void }) {
  return (
    <>
      {x.note && <p className={s.note}>{x.note}</p>}
      <h2 className={s.section}>You say</h2>
      <div className={s.list}>
        {x.say.map((id) => (
          <PhraseRow key={id} phrase={toPhrase(id)} onShow={onShow} />
        ))}
      </div>
      {x.hear && (
        <>
          <h2 className={s.section}>You may hear</h2>
          <div className={`${s.list} ${s.hear}`}>
            {x.hear.map((id) => (
              <PhraseRow key={id} phrase={toPhrase(id)} onShow={onShow} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

function PhraseRow({ phrase, onShow }: { phrase: Phrase; onShow: (p: Phrase) => void }) {
  return (
    <div className={s.row}>
      <SpeakButton text={phrase.sl} />
      <button className={s.rowText} onClick={() => (sfx.tap(), onShow(phrase))} aria-label={`Show large: ${phrase.sl}`}>
        <b>{phrase.sl}</b>
        <span>{phrase.en}</span>
      </button>
    </div>
  );
}

/** One sentence as big as it goes: to read aloud from, or to turn round and show to the person at the counter. */
function ShowCard({ phrase, onClose }: { phrase: Phrase; onClose: () => void }) {
  const long = phrase.sl.length;
  const size = long < 14 ? 60 : long < 24 ? 50 : 42;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopSpeech();
    };
  }, [onClose]);
  return (
    <motion.div className={s.show} role="dialog" aria-modal="true" aria-label={phrase.sl} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 360, damping: 36 }}>
      <button className={s.showClose} aria-label="Close" onClick={() => (sfx.tap(), onClose())}>
        <CloseIcon size={24} color="#fff" />
      </button>
      <div className={s.showBody}>
        <p className={s.showSl} lang="sl" style={{ fontSize: size }}>
          {phrase.sl}
        </p>
        <p className={s.showEn}>{phrase.en}</p>
      </div>
      {hasAudio() && (
        <div className={s.showActions}>
          <Button block variant="white" silent onClick={() => say(phrase.sl)}>
            Play
          </Button>
          <Button block variant="white" silent onClick={() => say(phrase.sl, true)}>
            Slowly
          </Button>
        </div>
      )}
    </motion.div>
  );
}

/** Emergency number as a siren badge: two tones per colour, like the other pictures. */
function SosArt() {
  return (
    <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden>
      <path d="M14 38 V28 a15 15 0 0 1 30 0 V38 Z" fill="var(--poppy)" />
      <path d="M29 13 a15 15 0 0 1 15 15 V38 H29 Z" fill="var(--poppy-shadow)" />
      <rect x="20" y="22" width="5" height="11" rx="2.5" fill="#fff" opacity="0.85" />
      <rect x="6" y="36" width="46" height="16" rx="6" fill="#fff" />
      <text x="29" y="49" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="13.5" fill="var(--poppy-shadow)">
        112
      </text>
      <path d="M29 3 V8 M7 12 L11 16 M51 12 L47 16" stroke="var(--gold)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
