import { motion, AnimatePresence } from 'motion/react';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Exercise, Option } from '../engine/types';
import { Pic } from '../components/Pic';
import { SoundCard } from '../components/SoundCard';
import { SpeakerIcon, TurtleIcon } from '../components/icons';
import { FalseMark, TrueMark } from '../stories/glyphs';
import { say, hasAudio, stopSpeech, canSay } from '../lib/speech';
import { hintSpans } from '../engine/hints';
import { sfx } from '../lib/sound';
import { Zlatko, type ZlatkoState } from '../characters/Zlatko';
import { CastMember } from '../characters/Cast';
import { CAST } from '../characters/names';
import { useGame } from '../store/game';
import s from './Lesson.module.css';
import { GlossText, plainText } from '../components/Gloss';
import { listen, type Listening, type ListenError } from '../lib/listen';
import { useShortScreen } from '../lib/useShortScreen';
import { matchSpoken } from '../lib/speakMatch';

export type Answer = { kind: 'option'; id: string } | { kind: 'tiles'; words: string[] } | { kind: 'text'; value: string } | { kind: 'spoken'; alts: string[] };

export interface ExProps<K extends Exercise['kind']> {
  ex: Extract<Exercise, { kind: K }>;
  locked: boolean; // after "Check"
  verdict: 'right' | 'wrong' | null;
  onAnswer: (a: Answer | null) => void;
  mascot: ZlatkoState;
}

/* ───────────── shared bits ───────────── */

export function SpeakButton({ text, big, slow }: { text: string; big?: boolean; slow?: boolean }) {
  if (!hasAudio()) return null;
  return (
    <button
      className={`${s.speak} ${big ? s.speakBig : ''}`}
      aria-label={slow ? 'Play slowly' : 'Play audio'}
      onClick={(e) => {
        e.stopPropagation();
        say(text, slow);
      }}
    >
      {slow ? <TurtleIcon size={big ? 30 : 22} color="#fff" /> : <SpeakerIcon size={big ? 34 : 24} color="#fff" />}
    </button>
  );
}

/** Plays Slovenian once when an exercise appears (Duolingo reads every Slovenian prompt aloud). */
function useAutoplay(text: string | undefined, delay = 400) {
  useEffect(() => {
    if (!text || !hasAudio()) return;
    const t = setTimeout(() => say(text), delay);
    return () => {
      clearTimeout(t);
      stopSpeech();
    };
  }, [text, delay]);
}

function ListenRow({ text }: { text: string }) {
  return (
    <div className={s.listenRow}>
      <SpeakButton text={text} big />
      <SpeakButton text={text} big slow />
    </div>
  );
}

/** False turns tap-for-meaning hints off (Legendary runs). */
export const HintsOn = createContext(true);

/** Slovenian text where known words are tappable: dotted underline → meanings popover (+ the word is spoken). */
/** Karaoke state of word `i` while a line plays (`at` = the word being spoken). */
const kara = (at: number | null | undefined, i: number) => (at == null ? undefined : i < at ? s.kSaid : i === at ? s.kNow : s.kNext);

/**
 * A Slovenian sentence with tap-for-meaning hints. `karaoke` (index of the word being spoken, see
 * stories/useKaraoke) greys out the words still to come and lights up the current one, without reflowing.
 */
export function HintText({ text, karaoke }: { text: string; karaoke?: number | null }) {
  const hintsOn = useContext(HintsOn);
  const spans = useMemo(() => hintSpans(text), [text]);
  const [open, setOpen] = useState<number | null>(null);
  // A one-word prompt's hint would just be the answer: only sentences get hints.
  const giveaway = !hintsOn || spans.length < 2;
  useEffect(() => {
    if (open === null) return;
    const close = () => setOpen(null);
    const t = setTimeout(() => document.addEventListener('pointerdown', close, { once: true }), 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener('pointerdown', close);
    };
  }, [open]);
  // word counter for the karaoke classes: spans hold whole words, in order (same split as karaokeWords)
  let w = 0;
  if (giveaway)
    return karaoke == null ? (
      <>{text}</>
    ) : (
      <>
        {(text.match(/\S+\s*/g) ?? []).map((tok, j) => (
          <span key={j} className={kara(karaoke, w++)}>
            {tok}
          </span>
        ))}
      </>
    );
  return (
    <span className={s.hintText}>
      {spans.map((sp, i) => {
        if (!sp.hint) return <span key={i} className={kara(karaoke, w++)}>{sp.text}</span>;
        const word = sp.text.replace(/[\s.,!?:;]+$/, '');
        const tail = sp.text.slice(word.length);
        const punct = tail.trimEnd();
        const space = tail.slice(punct.length);
        return (
          <span key={i}>
            {/* nowrap: a full stop or comma must never drop onto its own line below the word */}
            <span style={{ whiteSpace: 'nowrap' }}>
            <span className={s.hintWrap}>
              {/* one dotted underline per word (like Duolingo), even inside a phrase; any word opens the phrase's meaning */}
              {word.split(' ').map((part, j) => (
                <span key={j} className={kara(karaoke, w++)}>
                  {j > 0 && ' '}
                  <button
                    type="button"
                    className={`${s.hintWord} ${open === i ? s.hintOpen : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (canSay(sp.hint!.sl)) say(sp.hint!.sl);
                      setOpen(open === i ? null : i);
                    }}
                  >
                    {part}
                  </button>
                </span>
              ))}
              <AnimatePresence>
                {open === i && (
                  <motion.span className={s.hintPop} initial={{ opacity: 0, y: -4, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
                    {sp.hint.meanings.slice(0, 3).map((m) => (
                      <span key={m} className={s.hintRow}>
                        {m}
                      </span>
                    ))}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            <span className={kara(karaoke, w - 1)}>{punct}</span>
            </span>
            {space}
          </span>
        );
      })}
    </span>
  );
}

function PromptRow({ mascot, children, speak }: { mascot: ZlatkoState; children: React.ReactNode; speak?: string }) {
  const short = useShortScreen();
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  useAutoplay(speak, 450);
  return (
    <div className={s.promptRow}>
      <div className={s.promptMascot}>
        <Zlatko state={mascot} size={short ? 74 : 96} cosmetic={cosmetic} />
      </div>
      <motion.div className={s.bubble} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
        {speak && <SpeakButton text={speak} />}
        <span>{children}</span>
      </motion.div>
    </div>
  );
}

function OptionList({ options, selected, locked, verdict, answerId: _answerId, onPick, big, keys, silent }: { options: Option[]; selected: string | null; locked: boolean; verdict: 'right' | 'wrong' | null; answerId: string; onPick: (id: string) => void; big?: boolean; keys?: boolean; silent?: boolean }) {
  // Number keys 1, 2, 3… pick the matching row (the numbers are printed on the rows).
  useEffect(() => {
    if (!keys || locked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      const o = options[Number(e.key) - 1];
      if (!o) return;
      e.preventDefault();
      sfx.select();
      if (o.speak && !silent) say(o.speak);
      onPick(o.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keys, locked, options, onPick, silent]);
  return (
    <div className={s.optList}>
      {options.map((o, i) => {
        const isSel = selected === o.id;
        // Like Duolingo: a right pick turns green; a wrong pick just stays selected (the footer explains).
        const state = isSel ? (locked && verdict === 'right' ? 'right' : 'sel') : '';
        return (
          <motion.button
            key={o.id}
            className={`${s.opt} ${big ? s.optBig : ''} ${state ? s[state] : ''}`}
            initial={{ opacity: 0, y: 12 }}
            animate={isSel && locked && verdict === 'wrong' ? { opacity: 1, y: 0, x: [0, -8, 8, -6, 6, 0] } : { opacity: 1, y: 0 }}
            transition={{ delay: state ? 0 : i * 0.04 }}
            disabled={locked}
            onClick={() => {
              sfx.select();
              if (o.speak) say(o.speak);
              onPick(o.id);
            }}
          >
            <span className={s.optNum}>{i + 1}</span>
            <span className={s.optLabel}>{o.label}</span>
            {locked && verdict === 'right' && isSel && <Sparkles />}
          </motion.button>
        );
      })}
    </div>
  );
}

/** Little four-point stars that pop around a correct answer. */
export function Sparkles() {
  const spots = [
    { x: '8%', y: '-10%', d: 0, s: 16 },
    { x: '88%', y: '6%', d: 0.06, s: 12 },
    { x: '94%', y: '70%', d: 0.12, s: 16 },
    { x: '4%', y: '82%', d: 0.09, s: 11 },
    { x: '50%', y: '-16%', d: 0.15, s: 10 },
  ];
  return (
    <span className={s.sparkles} aria-hidden>
      {spots.map((p, i) => (
        <motion.svg
          key={i}
          width={p.s}
          height={p.s}
          viewBox="0 0 10 10"
          style={{ left: p.x, top: p.y }}
          initial={{ scale: 0, rotate: -30, opacity: 1 }}
          animate={{ scale: [0, 1.2, 0], rotate: 20, opacity: [1, 1, 0] }}
          transition={{ duration: 0.7, delay: p.d, ease: 'easeOut' }}
        >
          <path d="M5 0 Q5.6 4.4 10 5 Q5.6 5.6 5 10 Q4.4 5.6 0 5 Q4.4 4.4 5 0Z" fill="var(--alpine)" />
        </motion.svg>
      ))}
    </span>
  );
}

/** Between exercises: Zlatko leans in from the screen edge with a short line. */
export function PeekEx({ ex }: { ex: Extract<Exercise, { kind: 'say' }> }) {
  const short = useShortScreen();
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  return (
    <div className={s.peek}>
      <motion.div className={s.peekBubble} initial={{ scale: 0.6, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.25 }}>
        <TypeOut text={ex.text} />
      </motion.div>
      {/* Zlatko springs up from below, then rocks gently: whole body, both horns visible */}
      <motion.div
        className={s.peekMascot}
        initial={{ y: 260, rotate: -8 }}
        animate={{ y: 0, rotate: [-4, 4, -4] }}
        transition={{ y: { type: 'spring', stiffness: 260, damping: 15 }, rotate: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' } }}
      >
        <Zlatko state={ex.mood === 'cheer' ? 'celebrate' : 'talking'} size={short ? 180 : 230} cosmetic={cosmetic} />
      </motion.div>
    </div>
  );
}

/** Text that types itself out (speech-bubble feel). */
export function TypeOut({ text: rich, cps = 38, onDone }: { text: string; cps?: number; onDone?: () => void }) {
  const text = plainText(rich);
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = setInterval(() => {
      setN((k) => {
        if (k >= text.length) {
          clearInterval(id);
          return k;
        }
        return k + 1;
      });
    }, 1000 / cps);
    return () => clearInterval(id);
  }, [text, cps]);
  useEffect(() => {
    if (n >= text.length) onDone?.();
  }, [n, text.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // Once typed out, Slovenian bits ({sl|en}) become tappable.
  if (n >= text.length && rich !== text)
    return (
      <span className={s.typeOut}>
        <GlossText text={rich} />
      </span>
    );
  return (
    <span className={s.typeOut}>
      <span>{text.slice(0, n)}</span>
      <span className={s.typeGhost}>{text.slice(n)}</span>
    </span>
  );
}

/** Audio-only prompt (no text): big speaker + slow speaker, auto-plays. */
function AudioPrompt({ text }: { text: string }) {
  useAutoplay(text, 450);
  return <ListenRow text={text} />;
}

/* ───────────── teach ───────────── */

export function TeachEx({ ex }: { ex: Extract<Exercise, { kind: 'teach' }> }) {
  const short = useShortScreen();
  const w = ex.word;
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  useAutoplay(w.sl, 350);
  const g = w.gender ? { m: 'masculine', f: 'feminine', n: 'neuter' }[w.gender] : null;
  return (
    <div className={s.teach}>
      <motion.span className={s.newBadge} initial={{ scale: 0, rotate: -10 }} animate={{ scale: 1, rotate: -3 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }}>
        {ex.badge ?? 'New word'}
      </motion.span>
      <motion.div className={s.teachArt} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 16, delay: 0.05 }}>
        {w.pic ? <Pic id={w.pic} size={short ? 108 : 150} /> : <Zlatko state="talking" size={short ? 104 : 140} cosmetic={cosmetic} />}
      </motion.div>
      <button className={s.teachWord} onClick={() => say(w.sl)}>
        {w.sl}
      </button>
      <div className={s.teachSpeak}>
        <SpeakButton text={w.sl} big />
        <SpeakButton text={w.sl} big slow />
      </div>
      <p className={s.teachEn}>{w.en}</p>
      {g && <span className={`${s.gender} ${s['g' + w.gender]}`}>{g}</span>}
      {w.notes && <p className={s.teachNote}>{w.notes}</p>}
    </div>
  );
}

/* ───────────── choice (pick / meaning / choose) ───────────── */

export function ChoiceEx({ ex, locked, verdict, onAnswer, mascot }: ExProps<'choice'>) {
  const short = useShortScreen();
  const [sel, setSel] = useState<string | null>(null);
  const pick = (id: string) => {
    setSel(id);
    onAnswer({ kind: 'option', id });
  };
  if (ex.layout === 'cards') {
    return (
      <div className={s.exWrap}>
        <h2 className={s.exTitle}>{ex.prompt}</h2>
        <div className={s.cards}>
          {ex.options.map((o, i) => {
            const isSel = sel === o.id;
            const st = isSel ? (locked && verdict === 'right' ? 'right' : 'sel') : '';
            return (
              <motion.button
                key={o.id}
                className={`${s.card} ${st ? s[st] : ''}`}
                disabled={locked}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={st === 'right' && locked ? { opacity: 1, scale: [1, 1.08, 1] } : isSel && locked && verdict === 'wrong' ? { opacity: 1, scale: 1, x: [0, -8, 8, -6, 6, 0] } : { opacity: 1, scale: 1 }}
                transition={{ delay: st ? 0 : i * 0.05 }}
                onClick={() => {
                  sfx.select();
                  if (o.speak) say(o.speak);
                  pick(o.id);
                }}
              >
                {o.pic && <Pic id={o.pic} size={short ? 64 : 86} />}
                <span className={s.cardLabel}>{o.label}</span>
                {locked && verdict === 'right' && isSel && <Sparkles />}
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  }
  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{ex.title}</h2>
      <PromptRow mascot={mascot} speak={ex.speak}>
        {ex.speak ? <HintText text={ex.prompt} /> : ex.prompt}
      </PromptRow>
      <OptionList options={ex.options} selected={sel} locked={locked} verdict={verdict} answerId={ex.answerId} onPick={pick} />
    </div>
  );
}

/* ───────────── listen ───────────── */

export function ListenEx({ ex, locked, verdict, onAnswer }: ExProps<'listen'>) {
  const [sel, setSel] = useState<string | null>(null);
  useAutoplay(ex.speak);
  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{ex.title}</h2>
      <ListenRow text={ex.speak} />
      <OptionList
        options={ex.options}
        selected={sel}
        locked={locked}
        verdict={verdict}
        answerId={ex.answerId}
        onPick={(id) => {
          setSel(id);
          onAnswer({ kind: 'option', id });
        }}
        big
      />
    </div>
  );
}

/* ───────────── fill in the blank (gap / gap2) ───────────── */

type GapExercise = Extract<Exercise, { kind: 'gap' | 'gap2' }>;

/**
 * A Slovenian sentence with one or two blanks and three option rows. Picking a row drops its word(s)
 * into the blanks; the slots turn green on a right answer and shake on a wrong one. Keys 1 to 3 pick.
 */
export function GapEx({ ex, locked, verdict, onAnswer }: Omit<ExProps<'choice'>, 'ex'> & { ex: GapExercise }) {
  const [sel, setSel] = useState<string | null>(null);
  const chosen = ex.options.find((o) => o.id === sel);
  const state = !chosen ? 'empty' : locked ? (verdict === 'right' ? 'right' : 'wrong') : 'filled';
  const answer = ex.options.find((o) => o.id === ex.answerId);
  // after a wrong pair, each blank shows on its own whether its word was right (Kavo ✓ … mleko ✗)
  const slotState = (i: number) => (state === 'wrong' && chosen?.fills[i] === answer?.fills[i] ? 'right' : state);
  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{ex.title}</h2>
      <motion.p
        className={s.gapSentence}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={state === 'right' ? { scale: [1, 1.04, 1], opacity: 1 } : { scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
      >
        {ex.parts.map((part, i) => {
          // punctuation right after a blank hugs it ("kavo, prosim"), and never wraps away from it
          const lead = i > 0 ? (ex.parts[i].match(/^[.,!?;:…]+/)?.[0] ?? '') : '';
          const trail = i < ex.parts.length - 1 ? (ex.parts[i + 1].match(/^[.,!?;:…]+/)?.[0] ?? '') : '';
          return (
            <span key={i}>
              {part.slice(lead.length)}
              {i < ex.parts.length - 1 && (
                <span className={s.gapHold}>
                  <motion.span
                    className={`${s.gapSlot} ${s['gap_' + slotState(i)]} ${trail ? s.gapTight : ''}`}
                    animate={slotState(i) === 'wrong' ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                    transition={{ duration: 0.4 }}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={chosen ? chosen.id : 'empty'}
                        className={s.gapWord}
                        initial={{ y: 26, opacity: 0, scale: 0.7 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={{ y: -12, opacity: 0, scale: 0.8 }}
                        transition={{ type: 'spring', stiffness: 520, damping: 26, delay: i * 0.05 }}
                      >
                        {chosen ? chosen.fills[i] : ' '}
                      </motion.span>
                    </AnimatePresence>
                    {state === 'right' && i === 0 && <Sparkles />}
                  </motion.span>
                  {trail}
                </span>
              )}
            </span>
          );
        })}
      </motion.p>
      <OptionList
        options={ex.options}
        selected={sel}
        locked={locked}
        verdict={verdict}
        answerId={ex.answerId}
        onPick={(id) => {
          setSel(id);
          onAnswer({ kind: 'option', id });
        }}
        big
        keys
      />
    </div>
  );
}

/* ───────────── speak (say it out loud) ───────────── */

function MicGlyph({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="8" y="2.5" width="8" height="12.5" rx="4" fill="currentColor" />
      <path d="M5 11.5a7 7 0 0 0 14 0" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M12 18.5v3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

const IOS = typeof navigator !== 'undefined' && /iP(hone|ad|od)/.test(navigator.userAgent);
/** What the note under the mic says after a failed try. */
const MIC_NOTES: Record<'nothing' | 'denied' | 'unavailable' | 'failed', string> = {
  nothing: "I didn't catch that. Tap and try again.",
  denied: IOS
    ? 'Microphone access is off. Allow it in Settings → Apps → Safari → Microphone, then try again.'
    : 'Microphone access is off. Allow it in your browser’s site settings, then try again.',
  unavailable: IOS
    ? 'Your iPhone can’t listen in Slovenian here. Dictation must be on (Settings → General → Keyboard), and Apple doesn’t support Slovenian yet. I’ll skip speaking for now.'
    : 'This browser can’t recognise Slovenian speech. I’ll skip speaking for now.',
  failed: "Speech recognition isn't working right now. Tap \"Can't speak now\" to skip.",
};

export function SpeakEx({ ex, locked, onAnswer, mascot, onUnavailable }: ExProps<'speak'> & { onUnavailable?: () => void }) {
  const [phase, setPhase] = useState<'ready' | 'listening' | ListenError>('ready');
  const [partial, setPartial] = useState('');
  const [heardWords, setHeardWords] = useState<boolean[] | null>(null);
  const rec = useRef<Listening | null>(null);
  useEffect(() => () => rec.current?.stop(), []);

  const start = () => {
    if (locked) return;
    if (phase === 'listening') {
      rec.current?.stop();
      return;
    }
    stopSpeech();
    sfx.tap();
    setPartial('');
    setPhase('listening');
    rec.current = listen({
      onPartial: setPartial,
      onDone: (alts) => {
        setPhase('ready');
        setHeardWords(matchSpoken(alts, ex.accepted).words.map((w) => w.ok));
        onAnswer({ kind: 'spoken', alts });
      },
      onError: (r) => {
        setPhase(r);
        if (r === 'unavailable') onUnavailable?.();
      },
    });
  };

  const words = ex.text.split(/\s+/);
  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{ex.title}</h2>
      <PromptRow mascot={mascot} speak={ex.text}>
        <span className={s.speakLine}>
          {heardWords
            ? words.map((w, i) => (
                <span key={i} className={heardWords[i] ? s.wordHeard : s.wordMissed}>
                  {w}{' '}
                </span>
              ))
            : <HintText text={ex.text} />}
        </span>
      </PromptRow>
      <button className={`${s.micBtn} ${phase === 'listening' ? s.micOn : ''}`} onClick={start} disabled={locked || phase === 'unavailable'} aria-label={phase === 'listening' ? 'Stop' : 'Tap to speak'}>
        {phase === 'listening' ? (
          <span className={s.micBars} aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <motion.i key={i} animate={{ scaleY: [0.35, 1, 0.5, 0.9, 0.35] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.12 }} />
            ))}
          </span>
        ) : (
          <>
            <MicGlyph />
            <span>{heardWords ? 'Try again' : 'Tap to speak'}</span>
          </>
        )}
      </button>
      <p className={s.micNote} aria-live="polite">
        {phase === 'listening' ? partial || 'Listening…' : phase === 'ready' ? '' : MIC_NOTES[phase]}
      </p>
    </div>
  );
}

/* ───────────── tiles ───────────── */

/** The answer line and the word bank: tap a tile to place it, tap it again to take it back. */
function TileBoard({ id, tiles, placed, onChange, locked, verdict, speak }: { id: string; tiles: { id: string; text: string }[]; placed: string[]; onChange: (ids: string[]) => void; locked: boolean; verdict: 'right' | 'wrong' | null; speak: boolean }) {
  const byId = useMemo(() => Object.fromEntries(tiles.map((t) => [t.id, t])), [tiles]);
  return (
    <>
      <div className={`${s.answerLine} ${locked ? (verdict === 'right' ? s.lineRight : s.lineWrong) : ''}`}>
        <AnimatePresence>
          {placed.map((p) => (
            <motion.button
              layoutId={`tile-${id}-${p}`}
              key={p}
              className={s.tile}
              disabled={locked}
              transition={{ type: 'spring', stiffness: 600, damping: 32 }}
              onClick={() => {
                sfx.tap();
                onChange(placed.filter((x) => x !== p));
              }}
            >
              {byId[p].text}
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
      <div className={s.bank}>
        {tiles.map((t) => (
          <span key={t.id} className={s.slot}>
            {!placed.includes(t.id) ? (
              <motion.button
                layoutId={`tile-${id}-${t.id}`}
                className={s.tile}
                disabled={locked}
                transition={{ type: 'spring', stiffness: 600, damping: 32 }}
                onClick={() => {
                  sfx.select();
                  if (speak) say(t.text);
                  onChange([...placed, t.id]);
                }}
              >
                {t.text}
              </motion.button>
            ) : (
              <span className={s.tileGhost}>{t.text}</span>
            )}
          </span>
        ))}
      </div>
    </>
  );
}

export function TilesEx({ ex, locked, verdict, onAnswer, mascot }: ExProps<'tiles'>) {
  const [placed, setPlaced] = useState<string[]>([]); // tile ids in answer order
  // "Use keyboard" (listening only, like Duolingo): type what you hear instead of tapping tiles
  const [keyboard, setKeyboard] = useState(false);
  const [typed, setTyped] = useState('');
  const kbRef = useRef<HTMLTextAreaElement>(null);
  const byId = useMemo(() => Object.fromEntries(ex.tiles.map((t) => [t.id, t])), [ex.tiles]);

  const update = (next: string[]) => {
    setPlaced(next);
    onAnswer(next.length ? { kind: 'tiles', words: next.map((id) => byId[id].text) } : null);
  };

  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{keyboard ? 'Type what you hear' : ex.title}</h2>
      {ex.audioOnly && ex.speak ? (
        <AudioPrompt text={ex.speak} />
      ) : (
        <PromptRow mascot={mascot} speak={ex.speak}>
          {ex.promptLang === 'sl' ? <HintText text={ex.prompt} /> : ex.prompt}
        </PromptRow>
      )}
      {ex.audioOnly && !locked && (
        <button
          className={s.kbToggle}
          onClick={() => {
            sfx.tap();
            setKeyboard(!keyboard);
            setPlaced([]);
            setTyped('');
            onAnswer(null);
          }}
        >
          {keyboard ? 'Use word bank' : 'Use keyboard'}
        </button>
      )}
      {keyboard ? (
        <>
          <textarea
            ref={kbRef}
            className={s.input}
            value={typed}
            disabled={locked}
            placeholder="Type in Slovenian"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
            rows={2}
            autoFocus
            onChange={(e) => {
              const v = e.target.value.replace(/\n/g, '');
              setTyped(v);
              onAnswer(v.trim() ? { kind: 'text', value: v } : null);
            }}
          />
          <div className={s.specials}>
            {SPECIAL.map((c) => (
              <button
                key={c}
                className={s.special}
                disabled={locked}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  sfx.tap();
                  const v = insertAtCaret(kbRef.current, typed, c);
                  setTyped(v);
                  onAnswer({ kind: 'text', value: v });
                }}
              >
                {c}
              </button>
            ))}
          </div>
        </>
      ) : (
        <TileBoard id={ex.key} tiles={ex.tiles} placed={placed} onChange={update} locked={locked} verdict={verdict} speak={ex.promptLang === 'en' || !!ex.audioOnly} />
      )}
    </div>
  );
}

/* ───────────── type ───────────── */

const SPECIAL = ['č', 'š', 'ž'];

/** Puts a letter where the cursor is (not always at the end), and leaves the cursor right after it. */
function insertAtCaret(el: HTMLTextAreaElement | null, value: string, c: string): string {
  const from = el?.selectionStart ?? value.length;
  const to = el?.selectionEnd ?? from;
  if (el) requestAnimationFrame(() => el.setSelectionRange(from + c.length, from + c.length));
  return value.slice(0, from) + c + value.slice(to);
}

/** The answer box with the č/š/ž keys under it (shared by "type" and "type the number"). */
function TypeBox({ locked, lang, onAnswer, short }: { locked: boolean; lang: 'sl' | 'en'; onAnswer: (a: Answer | null) => void; short?: boolean }) {
  const [val, setVal] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current?.focus({ preventScroll: true }), 350);
    return () => clearTimeout(t);
  }, []);
  const set = (v: string) => {
    setVal(v);
    onAnswer(v.trim() ? { kind: 'text', value: v } : null);
  };
  return (
    <>
      <textarea
        ref={ref}
        className={`${s.input} ${short ? s.inputShort : ''}`}
        value={val}
        disabled={locked}
        placeholder={lang === 'sl' ? 'Type in Slovenian' : 'Type in English'}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        rows={short ? 1 : 2}
        onChange={(e) => set(e.target.value.replace(/\n/g, ''))}
      />
      {lang === 'sl' && (
        <div className={s.specials}>
          {SPECIAL.map((c) => (
            <button
              key={c}
              className={s.special}
              disabled={locked}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                sfx.tap();
                set(insertAtCaret(ref.current, val, c));
                ref.current?.focus({ preventScroll: true });
              }}
            >
              {c}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export function TypeEx({ ex, locked, onAnswer, mascot }: ExProps<'type'>) {
  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{ex.title}</h2>
      {ex.audioOnly && ex.speak ? (
        <AudioPrompt text={ex.speak} />
      ) : (
        <PromptRow mascot={mascot} speak={ex.speak}>
          {ex.promptLang === 'sl' ? <HintText text={ex.prompt} /> : ex.prompt}
        </PromptRow>
      )}
      <TypeBox locked={locked} lang={ex.answerLang} onAnswer={onAnswer} />
    </div>
  );
}

/* ───────────── type the number ───────────── */

/**
 * A giant number ("7") or price ("5 €") to write out in Slovenian. The figure pops in, bounces on a right
 * answer and shakes on a wrong one; a price sits on a gold price tag.
 */
export function NumberEx({ ex, locked, verdict, onAnswer }: ExProps<'number'>) {
  const [value, unit] = ex.price ? [ex.display.replace(/\s*€$/, ''), '€'] : [ex.display, ''];
  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{ex.title}</h2>
      <div className={s.numStage}>
        <motion.div
          className={`${s.numFigure} ${ex.price ? s.numPrice : ''} ${verdict ? s['num_' + verdict] : ''}`}
          initial={{ scale: 0.4, opacity: 0, rotate: ex.price ? -8 : 0 }}
          animate={
            verdict === 'right'
              ? { scale: [1, 1.16, 1], opacity: 1, rotate: ex.price ? -3 : 0, y: [0, -14, 0] }
              : verdict === 'wrong'
                ? { x: [0, -10, 10, -6, 6, 0], opacity: 1, scale: 1, rotate: ex.price ? -3 : 0 }
                : { scale: 1, opacity: 1, rotate: ex.price ? -3 : 0 }
          }
          transition={{ type: 'spring', stiffness: 380, damping: 16 }}
          aria-label={ex.display}
        >
          {ex.price && <span className={s.numHole} aria-hidden />}
          <span className={s.numValue}>{value}</span>
          {unit && <span className={s.numUnit}>{unit}</span>}
          {verdict === 'right' && <Sparkles />}
        </motion.div>
      </div>
      <TypeBox locked={locked} lang="sl" onAnswer={onAnswer} short />
    </div>
  );
}

/* ───────────── right or wrong ───────────── */

/** Bars of sound where the text would be: a line you can only hear. */
function SoundBars({ playing }: { playing?: boolean }) {
  return (
    <span className={s.soundBars} aria-hidden>
      {[0.5, 0.9, 0.6, 1, 0.45, 0.8, 0.55, 0.35].map((h, i) => (
        <motion.i key={i} style={{ scaleY: h }} animate={playing ? { scaleY: [h, 0.3, 1, h] } : { scaleY: h }} transition={playing ? { duration: 0.7, repeat: Infinity, delay: i * 0.06 } : { duration: 0.2 }} />
      ))}
    </span>
  );
}

/**
 * Slovenian on top, an English claim under it, and two big buttons (no tap-for-meaning: it would be the answer). The claim card tilts to the side you pick;
 * a wrong claim gets crossed out and the real meaning shows in the footer. Keys 1 (right) and 2 (wrong).
 */
export function JudgeEx({ ex, locked, verdict, onAnswer }: ExProps<'judge'>) {
  const [sel, setSel] = useState<'yes' | 'no' | null>(null);
  useAutoplay(ex.sl, 450);
  const pick = (id: 'yes' | 'no') => {
    sfx.select();
    setSel(id);
    onAnswer({ kind: 'option', id });
  };
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1' || e.key === '2') pick(e.key === '1' ? 'yes' : 'no');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const hidden = ex.audioOnly && !locked;
  const crossed = locked && ex.answerId === 'no';
  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{ex.title}</h2>
      {ex.audioOnly && <ListenRow text={ex.sl} />}
      <motion.div className={s.judgeCard} animate={{ rotate: sel === 'yes' ? 1.6 : sel === 'no' ? -1.6 : 0 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }}>
        {!hidden && (
          <div className={s.judgeSl}>
            {!ex.audioOnly && <SpeakButton text={ex.sl} />}
            <span>{ex.sl}</span>
          </div>
        )}
        <p className={`${s.judgeClaim} ${crossed ? s.judgeCrossed : ''}`}>{ex.claim}</p>
      </motion.div>
      <div className={s.judgeRow}>
        {(['yes', 'no'] as const).map((id) => {
          const Mark = id === 'yes' ? TrueMark : FalseMark;
          const st = sel === id ? (locked && verdict === 'right' ? s.right : s.sel) : '';
          return (
            <motion.button
              key={id}
              className={`${s.opt} ${s.judgeBtn} ${st}`}
              disabled={locked}
              animate={sel === id && locked && verdict === 'wrong' ? { x: [0, -8, 8, -6, 6, 0] } : sel === id && locked ? { scale: [1, 1.07, 1] } : {}}
              transition={{ duration: 0.4 }}
              onClick={() => pick(id)}
            >
              <Mark size={52} />
              <span>{id === 'yes' ? 'Right' : 'Wrong'}</span>
              {sel === id && locked && verdict === 'right' && <Sparkles />}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
/* ───────────── spell it ───────────── */

/**
 * Letter tiles into boxes, one box per letter. Tapping a filled box takes that letter back; on a keyboard you can
 * just type (Backspace undoes). Č, š and ž are tiles of their own, next to a plain twin that looks tempting.
 */
export function SpellEx({ ex, locked, verdict, onAnswer }: ExProps<'spell'>) {
  const short = useShortScreen();
  const size = [...ex.accepted[0]].length;
  const [placed, setPlaced] = useState<string[]>([]);
  const byId = useMemo(() => Object.fromEntries(ex.letters.map((l) => [l.id, l.text])), [ex.letters]);
  useAutoplay(ex.audioOnly ? ex.speak : undefined);
  const update = (next: string[]) => {
    setPlaced(next);
    onAnswer(next.length === size ? { kind: 'tiles', words: next.map((id) => byId[id]) } : null);
  };
  const put = (id: string) => {
    if (placed.length >= size) return;
    sfx.spell(placed.length);
    update([...placed, id]);
  };
  const take = (id: string) => {
    sfx.tap();
    update(placed.filter((p) => p !== id));
  };
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Backspace' && placed.length) return take(placed[placed.length - 1]);
      const hit = ex.letters.find((l) => !placed.includes(l.id) && l.text === e.key.toLowerCase());
      if (hit) put(hit.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const right = [...ex.accepted[0]];
  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{ex.title}</h2>
      {ex.audioOnly ? (
        <ListenRow text={ex.speak} />
      ) : (
        <div className={s.spellPrompt}>
          {ex.pic && <Pic id={ex.pic} size={short ? 84 : 112} />}
          <p className={s.spellEn}>{ex.prompt}</p>
        </div>
      )}
      <div className={s.spellBoxes} aria-label={placed.map((id) => byId[id]).join('') || 'Empty'}>
        {Array.from({ length: size }, (_, i) => {
          const id = placed[i];
          const tone = !locked ? '' : verdict === 'right' || byId[id] === right[i] ? s.boxRight : s.boxWrong;
          return (
            <span key={i} className={`${s.spellBox} ${tone}`}>
              {id && (
                <motion.button
                  layoutId={`letter-${ex.key}-${id}`}
                  className={s.spellSet}
                  disabled={locked}
                  animate={locked && verdict === 'right' ? { y: [0, -10, 0] } : {}}
                  transition={locked ? { duration: 0.35, delay: i * 0.05 } : { type: 'spring', stiffness: 620, damping: 32 }}
                  onClick={() => take(id)}
                >
                  {byId[id]}
                </motion.button>
              )}
            </span>
          );
        })}
      </div>
      <div className={s.letterBank}>
        {ex.letters.map((l) => (
          <span key={l.id} className={s.letterSlot}>
            {!placed.includes(l.id) && (
              <motion.button layoutId={`letter-${ex.key}-${l.id}`} className={s.letter} disabled={locked} transition={{ type: 'spring', stiffness: 620, damping: 32 }} onClick={() => put(l.id)}>
                {l.text}
              </motion.button>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ───────────── match pairs ───────────── */

/**
 * Match the pairs. `matchAudio`: the left column is sound cards (no text) that play their Slovenian word;
 * a right pair turns both cards green, reveals the word on the sound card, then fades them like a normal match.
 */
export function MatchEx({ ex, onDone, onMistake }: { ex: Extract<Exercise, { kind: 'match' | 'matchAudio' }>; onDone: () => void; onMistake: (wordId: string) => void }) {
  const audio = ex.kind === 'matchAudio';
  const left = useMemo(() => [...ex.pairs].sort(() => Math.random() - 0.5), [ex.pairs]);
  const right = useMemo(() => [...ex.pairs].sort(() => Math.random() - 0.5), [ex.pairs]);
  const [selL, setSelL] = useState<string | null>(null);
  const [selR, setSelR] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [bad, setBad] = useState<[string, string] | null>(null);
  const [fresh, setFresh] = useState<string | null>(null); // just matched: green for a moment (audio match)
  const [streak, setStreak] = useState(0);
  useEffect(() => () => stopSpeech(), []);

  useEffect(() => {
    if (!selL || !selR) return;
    if (selL === selR) {
      const n = streak + 1;
      setStreak(n);
      sfx.combo(n);
      const next = [...done, selL];
      setDone(next);
      setSelL(null);
      setSelR(null);
      if (audio) {
        setFresh(selL);
        setTimeout(() => setFresh((f) => (f === selL ? null : f)), 650);
      }
      if (next.length === ex.pairs.length) setTimeout(onDone, audio ? 750 : 350);
    } else {
      sfx.wrong();
      setStreak(0);
      setBad([selL, selR]);
      onMistake(selL);
      setTimeout(() => {
        setBad(null);
        setSelL(null);
        setSelR(null);
      }, 500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selL, selR]);

  const cell = (side: 'L' | 'R', id: string, label: string) => {
    const isDone = done.includes(id);
    const isSel = side === 'L' ? selL === id : selR === id;
    const isBad = bad && (side === 'L' ? bad[0] === id : bad[1] === id);
    const isFresh = fresh === id;
    if (side === 'L' && audio)
      return (
        <SoundCard
          key={side + id}
          text={label}
          revealed={isDone}
          tone={isFresh ? 'right' : isDone ? 'done' : isBad ? 'bad' : isSel ? 'sel' : 'idle'}
          disabled={!!bad}
          onPress={() => {
            // a matched card can be tapped again just to hear it
            if (isDone) return;
            sfx.select();
            setSelL(id);
          }}
        />
      );
    return (
      <motion.button
        key={side + id}
        className={`${s.opt} ${s.matchCell} ${isFresh ? s.right : isDone ? s.matched : isBad ? s.wrong : isSel ? s.sel : ''}`}
        disabled={isDone || !!bad}
        animate={isBad ? { x: [0, -6, 6, -4, 4, 0] } : isFresh ? { scale: [1, 1.08, 1] } : isDone && !audio ? { scale: [1, 1.08, 1] } : {}}
        transition={{ duration: 0.35 }}
        onClick={() => {
          sfx.select();
          if (side === 'L') {
            say(label);
            setSelL(id);
          } else setSelR(id);
        }}
      >
        <span className={s.optLabel}>{label}</span>
      </motion.button>
    );
  };

  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{ex.title}</h2>
      <div className={s.matchGrid}>
        <div className={s.matchCol}>{left.map((p) => cell('L', p.id, p.sl))}</div>
        <div className={s.matchCol}>{right.map((p) => cell('R', p.id, p.en))}</div>
      </div>
    </div>
  );
}

/* ───────────── dialogue ───────────── */

export function DialogueEx({ ex, locked, verdict, onAnswer }: ExProps<'dialogue'>) {
  const short = useShortScreen();
  const [shown, setShown] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [showEn, setShowEn] = useState<number | null>(null);
  // Lines appear one by one; each speaker uses their own voice and the next line waits for the audio.
  const [spoken, setSpoken] = useState(0); // lines whose audio has finished
  useEffect(() => {
    if (shown >= ex.lines.length || spoken < shown) return;
    const i = shown;
    const line = ex.lines[i];
    const t = setTimeout(
      () => {
        sfx.pop();
        setShown(i + 1);
        let fallback: ReturnType<typeof setTimeout> | undefined;
        const done = () => {
          clearTimeout(fallback);
          setSpoken((n) => Math.max(n, i + 1));
        };
        if (line.who !== 'you' && hasAudio()) {
          fallback = setTimeout(done, 7000);
          say(line.sl, false, line.who, () => setTimeout(done, 300));
        } else fallback = setTimeout(done, 1100);
      },
      i === 0 ? 350 : 200,
    );
    return () => clearTimeout(t);
  }, [shown, spoken, ex.lines]);
  useEffect(() => () => stopSpeech(), []);

  const talking = spoken < shown || shown < ex.lines.length;
  const castState = locked ? (verdict === 'right' ? 'happy' : 'sad') : talking ? 'talking' : 'idle';
  const ready = spoken >= ex.lines.length;
  const heardOnly = ex.mode === 'listen' && !locked;
  const [placed, setPlaced] = useState<string[]>([]);
  const said = ex.mode === 'build' ? !!placed.length : !!sel;

  return (
    <div className={s.exWrap}>
      <h2 className={s.exTitle}>{ex.prompt}</h2>
      <div className={s.dialogue}>
        <div className={s.castStage}>
          <CastMember who={ex.cast} state={castState} size={short ? 84 : 104} />
          <span className={s.castName}>{CAST[ex.cast].name}</span>
        </div>
        <div className={s.chat}>
          <AnimatePresence>
            {ex.lines.slice(0, shown).map((l, i) => (
              <motion.button
                key={i}
                className={`${s.chatBubble} ${l.who === 'you' ? s.chatYou : ''}`}
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                aria-label={heardOnly && l.who !== 'you' ? 'Play this line again' : undefined}
                onClick={() => {
                  if (!heardOnly) setShowEn(showEn === i ? null : i);
                  say(l.sl, false, l.who === 'you' ? 'narrator' : l.who);
                }}
              >
                {l.who === 'you' ? <span>{l.sl}</span> : heardOnly ? <SoundBars playing={i === shown - 1 && spoken < shown} /> : ex.mode === 'listen' ? <span>{l.sl}</span> : <TypeOut text={l.sl} cps={16} />}
                {showEn === i && <em className={s.chatEn}>{l.en}</em>}
              </motion.button>
            ))}
          </AnimatePresence>
          {ready && said && locked && verdict === 'right' && (
            <motion.div className={`${s.chatBubble} ${s.chatYou}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <span>{ex.answerText}</span>
            </motion.div>
          )}
        </div>
      </div>
      {ready && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <p className={s.hint}>{ex.mode === 'build' ? `Say: “${ex.reply}”` : heardOnly ? 'Tap a bubble to hear it again.' : 'Tap a bubble to see the English.'}</p>
          {ex.mode === 'build' && ex.tiles ? (
            <TileBoard
              id={ex.key}
              tiles={ex.tiles}
              placed={placed}
              locked={locked}
              verdict={verdict}
              speak
              onChange={(next) => {
                setPlaced(next);
                onAnswer(next.length ? { kind: 'tiles', words: next.map((id) => ex.tiles!.find((t) => t.id === id)!.text) } : null);
              }}
            />
          ) : (
          <OptionList
            options={ex.options}
            selected={sel}
            locked={locked}
            verdict={verdict}
            answerId={ex.answerId}
            onPick={(id) => {
              setSel(id);
              onAnswer({ kind: 'option', id });
            }}
          />
          )}
        </motion.div>
      )}
    </div>
  );
}
