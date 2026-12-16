/**
 * Flash cards (Practice → Every day): your learned words, one card at a time.
 * Tap (or the Flip button) turns the card; then "Again" / "Hard" / "Got it", or swipe the turned card
 * left (again) or right (got it). Grades go to FSRS through the normal session path; XP is small (self-graded).
 * Deck rules live in src/lib/flashcards.ts.
 */
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useGame, type LessonSummary } from '../store/game';
import { VOCAB_BY_ID } from '../content/vocab';
import type { Word } from '../content/types';
import { buildDeck, flashDone, flashKnown, flashProgress, flashXp, FLASH_MIN_WORDS, gradeCard, startFlash, type FlashDirection, type FlashGrade, type FlashState } from '../lib/flashcards';
import { Button } from '../components/ui/Button';
import { CloseIcon } from '../components/icons';
import { Pic } from '../components/Pic';
import { Results } from '../lesson/Results';
import { SpeakButton } from '../lesson/exercises';
import { hasAudio, say, stopSpeech } from '../lib/speech';
import { sfx } from '../lib/sound';
import { navigate } from '../lib/router';
import s from './FlashCards.module.css';

const DIR_KEY = 'slovingo-flash-direction';
const GENDER: Record<string, string> = { m: 'masculine', f: 'feminine', n: 'neuter' };

function savedDirection(): FlashDirection {
  try {
    return localStorage.getItem(DIR_KEY) === 'en-sl' ? 'en-sl' : 'sl-en';
  } catch {
    return 'sl-en';
  }
}

export default function FlashCards() {
  const deck = useMemo(() => buildDeck(useGame.getState().srs, new Date()).filter((id) => VOCAB_BY_ID[id]), []);
  useEffect(() => {
    if (deck.length < FLASH_MIN_WORDS) navigate('/practice');
  }, [deck.length]);
  if (deck.length < FLASH_MIN_WORDS) return null;
  return <FlashSession deck={deck} />;
}

function FlashSession({ deck }: { deck: string[] }) {
  const [st, setSt] = useState<FlashState>(() => startFlash(deck));
  const [dir, setDir] = useState<FlashDirection>(savedDirection);
  const [flipped, setFlipped] = useState(false);
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  const completeLesson = useGame((g) => g.completeLesson);
  const id = st.queue[0];
  const word = id ? VOCAB_BY_ID[id] : undefined;
  useEffect(() => () => stopSpeech(), []);

  // the Slovenian side speaks when it shows up
  useEffect(() => {
    if (!word || !hasAudio()) return;
    const slShowing = dir === 'sl-en' ? !flipped : flipped;
    if (!slShowing) return;
    const t = setTimeout(() => say(word.sl), flipped ? 250 : 350);
    return () => clearTimeout(t);
  }, [word, flipped, dir, st.seen]);

  const flip = () => {
    if (flipped) return;
    sfx.whoosh();
    setFlipped(true);
  };

  const grade = (g: FlashGrade) => {
    if (!flipped) return;
    if (g === 'again') sfx.wrong();
    else sfx.correct();
    const next = gradeCard(st, g);
    setFlipped(false);
    setSt(next);
    if (flashDone(next)) finish(next);
  };

  const finish = (end: FlashState) => {
    stopSpeech();
    const known = flashKnown(end);
    const ids = Object.keys(end.results);
    const sum = completeLesson({
      lessonId: null,
      correct: known,
      total: ids.length,
      mistakes: ids.length - known,
      maxCombo: 0,
      words: ids,
      wordResults: end.results,
      fixedXp: flashXp(known),
    });
    setTimeout(() => {
      sfx.complete();
      setSummary(sum);
    }, 350);
  };

  const toggleDir = () => {
    const d: FlashDirection = dir === 'sl-en' ? 'en-sl' : 'sl-en';
    sfx.select();
    setDir(d);
    setFlipped(false);
    try {
      localStorage.setItem(DIR_KEY, d);
    } catch {
      /* not saved: fine */
    }
  };

  if (summary) {
    const known = flashKnown(st);
    const total = Object.keys(st.results).length;
    return (
      <Results
        summary={summary}
        accuracy={total ? known / total : 1}
        maxCombo={0}
        practice
        heading="Deck done!"
        message={`You knew ${known} of ${total} words. The ones you missed come back sooner.`}
        onDone={() => navigate('/practice')}
      />
    );
  }

  return (
    <div className={s.screen}>
      <div className={s.header}>
        <button className={s.close} onClick={() => navigate('/practice')} aria-label="Close">
          <CloseIcon size={26} />
        </button>
        <div className={s.bar}>
          <motion.span className={s.fill} animate={{ width: `${Math.max(4, flashProgress(st) * 100)}%` }} transition={{ type: 'spring', stiffness: 220, damping: 18 }} />
        </div>
        <button className={s.dir} onClick={toggleDir} aria-label={dir === 'sl-en' ? 'Showing Slovenian first. Switch to English first' : 'Showing English first. Switch to Slovenian first'}>
          {dir === 'sl-en' ? 'SL' : 'EN'}
          <ArrowGlyph />
          {dir === 'sl-en' ? 'EN' : 'SL'}
        </button>
      </div>

      <div className={s.stage}>
        <div className={s.stackBack} aria-hidden />
        <div className={s.stackMid} aria-hidden />
        <AnimatePresence mode="popLayout">
          {word && <Card key={`${id}-${st.seen}`} word={word} dir={dir} flipped={flipped} onFlip={flip} onSwipe={grade} />}
        </AnimatePresence>
      </div>

      <div className={s.footer}>
        {flipped ? (
          <div className={s.grades}>
            <Button variant="danger" onClick={() => grade('again')} silent>
              Again
            </Button>
            <Button variant="white" onClick={() => grade('hard')} silent>
              Hard
            </Button>
            <Button onClick={() => grade('good')} silent>
              Got it
            </Button>
          </div>
        ) : (
          <Button block variant="sea" onClick={flip} silent>
            Flip
          </Button>
        )}
        <p className={s.hint}>{flipped ? 'Swipe right if you knew it, left if not.' : `${st.queue.length} card${st.queue.length === 1 ? '' : 's'} left`}</p>
      </div>
    </div>
  );
}

function Card({ word, dir, flipped, onFlip, onSwipe }: { word: Word; dir: FlashDirection; flipped: boolean; onFlip: () => void; onSwipe: (g: FlashGrade) => void }) {
  const x = useMotionValue(0);
  const tilt = useTransform(x, [-200, 200], [-12, 12]);
  const yes = useTransform(x, [20, 110], [0, 1]);
  const no = useTransform(x, [-110, -20], [1, 0]);
  const [leaving, setLeaving] = useState<FlashGrade | null>(null);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 110 || info.velocity.x > 600) {
      setLeaving('good');
      onSwipe('good');
    } else if (info.offset.x < -110 || info.velocity.x < -600) {
      setLeaving('again');
      onSwipe('again');
    }
  };

  const slFace = (
    <>
      {word.pic && dir === 'sl-en' && (
        <span className={s.pic}>
          <Pic id={word.pic} size={96} />
        </span>
      )}
      <span className={s.lang}>Slovenian</span>
      <b className={s.word} lang="sl">
        {word.sl}
      </b>
      {word.gender && <span className={s.gender}>{GENDER[word.gender]}</span>}
    </>
  );
  const enFace = (
    <>
      {word.pic && dir === 'en-sl' && (
        <span className={s.pic}>
          <Pic id={word.pic} size={96} />
        </span>
      )}
      <span className={s.lang}>English</span>
      <b className={s.word}>{word.en}</b>
    </>
  );
  const front = dir === 'sl-en' ? slFace : enFace;
  const back = dir === 'sl-en' ? enFace : slFace;

  return (
    <motion.div
      className={s.cardWrap}
      style={{ x, rotate: tilt }}
      drag={flipped ? 'x' : false}
      dragSnapToOrigin
      dragElastic={0.7}
      onDragEnd={onDragEnd}
      initial={{ scale: 0.9, y: 24, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      exit={{ x: leaving === 'again' ? -420 : leaving === 'good' ? 420 : 0, y: leaving ? 0 : -30, opacity: 0, transition: { duration: 0.28 } }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
    >
      <motion.button className={s.card} onClick={onFlip} animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }} aria-label={flipped ? 'Card' : 'Flip the card'}>
        <span className={s.face}>
          {front}
          <span className={s.tapHint}>Tap to flip</span>
        </span>
        <span className={`${s.face} ${s.faceBack}`}>
          {back}
          <span className={s.other} lang={dir === 'sl-en' ? 'sl' : undefined}>
            {dir === 'sl-en' ? word.sl : word.en}
          </span>
          {word.notes && <span className={s.notes}>{word.notes}</span>}
        </span>
      </motion.button>
      {(dir === 'sl-en' ? !flipped : flipped) && (
        <span className={s.speak}>
          <SpeakButton text={word.sl} />
        </span>
      )}
      <motion.span className={`${s.stamp} ${s.stampYes}`} style={{ opacity: yes }} aria-hidden>
        Got it
      </motion.span>
      <motion.span className={`${s.stamp} ${s.stampNo}`} style={{ opacity: no }} aria-hidden>
        Again
      </motion.span>
    </motion.div>
  );
}

function ArrowGlyph() {
  return (
    <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden>
      <path d="M2 4.5 H14 M10.5 1 L14 4.5 L10.5 8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 9.5 H4 M7.5 6 L4 9.5 L7.5 13" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.45" />
    </svg>
  );
}
