import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Exercise } from '../engine/types';
import { guardBack, navigate } from '../lib/router';
import { SKIP_HEARTS, isSloveneForm, toTextMatch } from '../engine/build';
import { checkAnswer, checkTiles, closestAnswer, type CheckResult } from '../lib/answer';
import { sfx } from '../lib/sound';
import { canSay, listenOk, pauseListening, say, stopSpeech } from '../lib/speech';
import { currentHearts } from '../lib/hearts';
import { useGame, type LessonSummary } from '../store/game';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Button } from '../components/ui/Button';
import { CheckIcon, CloseIcon, HeartIcon, BookIcon, FlagIcon } from '../components/icons';
import { openFeedback } from '../lib/feedback';
import { describeExercise } from '../engine/report';
import { nextRound, roundMessage } from '../engine/progress';
import { LESSON_BY_ID } from '../content/units';
import { Zlatko, type ZlatkoState } from '../characters/Zlatko';
import { TIP_BY_ID } from '../content/tips';
import { TipView } from '../components/TipView';
import { HintsOn, ChoiceEx, DialogueEx, GapEx, JudgeEx, SpellEx, ListenEx, MatchEx, NumberEx, PeekEx, SpeakEx, TeachEx, TilesEx, TypeEx, type Answer } from './exercises';
import { pauseSpeaking } from '../lib/listen';
import { matchSpoken } from '../lib/speakMatch';
import { Results } from './Results';
import { LegendaryBar, LegendaryCheckpoint, LegendaryFail } from './Legendary';
import { SkipFail, TestHearts } from './SkipTest';
import type { Unit } from '../content/types';
import { ChestModal } from '../components/ChestModal';
import { LEGENDARY } from '../lib/xp';
import s from './Lesson.module.css';

const CHEERS: Record<number, string> = {
  5: 'Five in a row! {Odlično|Excellent}!',
  10: 'Ten in a row?! The horns are glowing.',
  15: "Fifteen! I'm telling everyone in Maribor.",
};
const FIX_LINES = ["Let's fix the ones you missed!", 'Round two for those tricky ones!', 'Mistakes are just practice in disguise. Again!'];
/** Taps this soon after a card or a feedback sheet appears belong to the screen before it. */
const TAP_GUARD_MS = 260;
const isRetry = (e: Exercise) => /r$/.test(e.key);
/** Heard-only exercises that still work with their text shown: "Can't listen now" turns them into that. */
const isHeard = (e: Exercise) => ((e.kind === 'judge' || e.kind === 'spell') && !!e.audioOnly) || (e.kind === 'dialogue' && e.mode === 'listen');
const isAudioOnly = (e: Exercise) => e.kind === 'listen' || ((e.kind === 'tiles' || e.kind === 'type') && !!e.audioOnly) || isHeard(e);
/** The same exercise without its sound (audio matches become normal matches). */
const withText = (e: Exercise): Exercise =>
  e.kind === 'matchAudio' ? toTextMatch(e)
  : e.kind === 'dialogue' && e.mode === 'listen' ? { ...e, key: e.key + 't', mode: undefined }
  : e.kind === 'judge' && e.audioOnly ? { ...e, key: e.key + 't', audioOnly: undefined, title: 'Does it mean this?' }
  : e.kind === 'spell' && e.audioOnly ? { ...e, key: e.key + 't', audioOnly: undefined, title: 'Spell it in Slovenian' }
  : e;
let sayKey = 0;
const sayItem = (text: string, mood: 'cheer' | 'fix'): Exercise => ({ key: `say-${++sayKey}`, kind: 'say', text, mood, words: [] });

const PRAISE = [
  ['Odlično!', 'Excellent!'],
  ['Super!', 'Great!'],
  ['Bravo!', 'Well done!'],
  ['Tako je!', "That's right!"],
  ['Zelo dobro!', 'Very good!'],
];

interface Props {
  lessonId: string | null; // null = practice
  build: () => Exercise[];
  tipId?: string;
  onExit: () => void;
  /** Legendary replay: one heart of its own, no tip, no hints, a wrong answer ends the run, gold bar with a banked checkpoint. */
  /** Unit skip test ('test'): SKIP_HEARTS hearts of its own, no tip, no hints, no re-queued mistakes; out of hearts = a friendly fail. */
  /** Daily refresh ('refresh') and Weak spot ('weak'): practice sessions (no hearts, mistakes come back); a refresh pays the day's bonus chest. */
  mode?: 'lesson' | 'legendary' | 'test' | 'refresh' | 'weak';
  lessonTitle?: string;
  /** Legendary / skip test "Try again" (the caller remounts the run). */
  onRetry?: () => void;
  /** Skip test: the unit it unlocks. */
  testUnit?: Unit;
  /** Results slide wording (practice modes). */
  resultsText?: { heading: string; message: string };
}

type Verdict = { ok: boolean; check?: CheckResult; correct: string; picked?: string; freeMiss?: boolean; retry?: boolean };

/** "Meaning: …" only when it adds something (not when the answer already is the English). */
const showMeaning = (meaning: string | undefined, answer: string): meaning is string =>
  !!meaning && meaning.toLowerCase().replace(/[.!?,]/g, '').trim() !== answer.toLowerCase().replace(/[.!?,]/g, '').trim();

/** Like Duolingo: a missed speaking exercise can be tried again (3 tries in all) before it moves on. */
const SPEAK_TRIES = 3;

/** The very first lessons don't cost hearts: nobody should be punished on day one. */
const HEART_FREE = new Set(['u1l1', 'u1l2']);

export function LessonPlayer({ lessonId, build, tipId, onExit, mode = 'lesson', lessonTitle, onRetry, testUnit, resultsText }: Props) {
  const legendary = mode === 'legendary';
  const test = mode === 'test';
  // both runs have hearts of their own: account hearts are never used or lost
  const ownHearts = legendary || test;
  // practice rounds 2–4 of a lesson node (and replays of a finished one) never cost hearts: repetition should feel safe
  const [roundFree] = useState(() => mode === 'lesson' && !!lessonId && !!LESSON_BY_ID[lessonId] && nextRound(useGame.getState().lessons[lessonId], LESSON_BY_ID[lessonId]) > 0);
  const seenTips = useGame((g) => g.seenTips);
  const markTipSeen = useGame((g) => g.markTipSeen);
  const hearts = useGame((g) => g.hearts);
  const spendHeart = useGame((g) => g.spendHeart);
  const completeLesson = useGame((g) => g.completeLesson);
  const cosmetic = useGame((g) => g.cosmeticEquipped);

  const initial = useMemo(build, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [queue, setQueue] = useState<Exercise[]>(initial);
  const [pos, setPos] = useState(0);
  const [speakTries, setSpeakTries] = useState(0);
  // speech recognition reported it can't run here (iPhone: Dictation off / no Slovenian): skip speaking
  const [speakDead, setSpeakDead] = useState(false);
  useEffect(() => setSpeakTries(0), [pos]);
  // when the current card or feedback sheet appeared, and the exercise we last moved on from (see next())
  const shownAt = useRef(0);
  const movedFrom = useRef<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [wordResults, setWordResults] = useState<Record<string, 'again' | 'hard' | 'good'>>({});
  const [mascot, setMascot] = useState<ZlatkoState>('talking');
  const [phase, setPhase] = useState<'tip' | 'play' | 'checkpoint' | 'failed' | 'results'>(!ownHearts && tipId && !seenTips.includes(tipId) ? 'tip' : 'play');
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  const [overlay, setOverlay] = useState<'quit' | 'hearts' | null>(() => (lessonId !== null && !ownHearts && !roundFree && !HEART_FREE.has(lessonId) && currentHearts({ hearts: useGame.getState().hearts, updatedAt: useGame.getState().heartsUpdatedAt }, Date.now()).hearts <= 0 ? 'hearts' : null));
  const [praise, setPraise] = useState(PRAISE[0]);
  const [pulse, setPulse] = useState(0); // fires the progress-bar ring burst
  const [fixAnnounced, setFixAnnounced] = useState(false);
  const [lostHeart, setLostHeart] = useState(0);
  // Legendary: the run's own single heart, and the XP banked at the halfway checkpoint
  const [runHearts, setRunHearts] = useState(test ? SKIP_HEARTS : 1);
  const [banked, setBanked] = useState(0);
  const [failChest, setFailChest] = useState<string[]>([]);
  const [openChest, setOpenChest] = useState<string | null>(null);

  const ex = queue[pos];
  const practice = lessonId === null;
  useLayoutEffect(() => {
    shownAt.current = performance.now();
  }, [pos, verdict, phase]);
  // Back button / iPhone edge swipe mid-lesson: ask first, like the X does
  const asking = overlay !== null;
  useEffect(() => {
    if (phase !== 'play' || asking) return;
    return guardBack(() => {
      setOverlay('quit');
      return true;
    });
  }, [phase, asking]);
  // Dev-only hook used by the Playwright autoplayer (scripts/play.mjs)
  if (import.meta.env.DEV) (window as unknown as { __ex?: Exercise }).__ex = phase === 'play' ? ex : undefined;

  // Zlatko "reads" each new prompt, then idles
  useEffect(() => {
    setMascot('talking');
    const t = setTimeout(() => setMascot('idle'), 1300);
    return () => clearTimeout(t);
  }, [pos]);

  const markWords = (ids: string[], r: 'again' | 'hard' | 'good') =>
    setWordResults((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        const old = next[id];
        // worst result wins
        if (!old || r === 'again' || (r === 'hard' && old === 'good')) next[id] = r;
      }
      return next;
    });

  const registerCorrect = (wordIds: string[], hard = false) => {
    const c = combo + 1;
    setCombo(c);
    setMaxCombo((m) => Math.max(m, c));
    setCorrect((n) => n + 1);
    markWords(wordIds, hard ? 'hard' : 'good');
    sfx.correct();
    if (c >= 2) setTimeout(() => sfx.combo(c), 180);
    setPulse((p) => p + 1);
    // Zlatko peeks in to cheer on combo milestones
    // not after the last exercise: a finished lesson goes straight to the results (they show the best combo)
    if (CHEERS[c] && !ownHearts) setQueue((q) => (pos + 1 < q.length ? [...q.slice(0, pos + 1), sayItem(CHEERS[c], 'cheer'), ...q.slice(pos + 1)] : q));
    setMascot('happy');
    setPraise(PRAISE[Math.floor(Math.random() * PRAISE.length)]);
  };

  const registerWrong = (e: Exercise) => {
    setCombo(0);
    setMistakes((n) => n + 1);
    markWords(e.words, 'again');
    sfx.wrong();
    setMascot('sad');
    // Speech recognition misfires a lot: a missed speaking exercise costs no heart and isn't repeated.
    if (e.kind === 'speak') return;
    // Legendary: the run's one heart goes, account hearts are untouched, nothing is re-queued (the run ends)
    if (legendary) {
      setRunHearts(0);
      setLostHeart((n) => n + 1);
      return;
    }
    // Skip test: one of its own hearts goes; mistakes aren't re-queued (it's a test, not a lesson)
    if (test) {
      setRunHearts((h) => Math.max(0, h - 1));
      setLostHeart((n) => n + 1);
      return;
    }
    if (!practice && !roundFree && !HEART_FREE.has(lessonId ?? '')) {
      spendHeart();
      setLostHeart((n) => n + 1);
    }
    // Re-queue a fresh copy at the end so the learner meets it again
    setQueue((q) => [...q, { ...e, key: e.key + 'r' }]);
  };

  const check = () => {
    if (!ex || !answer) return;
    let ok = false;
    let res: CheckResult | undefined;
    let correctText = '';
    let picked: string | undefined;
    if (ex.kind === 'judge') {
      ok = answer.kind === 'option' && answer.id === ex.answerId;
      correctText = ex.sl;
    } else if (ex.kind === 'spell' && answer.kind === 'tiles') {
      res = checkAnswer(answer.words.join(''), ex.accepted, { typos: false });
      ok = res.ok;
      correctText = ex.accepted[0];
    } else if (ex.kind === 'dialogue' && ex.mode === 'build' && answer.kind === 'tiles') {
      res = checkTiles(answer.words, ex.accepted ?? [ex.answerText]);
      ok = res.ok;
      correctText = ex.answerText;
    } else if (ex.kind === 'choice' || ex.kind === 'listen' || ex.kind === 'dialogue' || ex.kind === 'gap' || ex.kind === 'gap2') {
      ok = answer.kind === 'option' && answer.id === ex.answerId;
      correctText = ex.answerText;
      const opt = answer.kind === 'option' && 'options' in ex ? ex.options.find((o) => o.id === answer.id) : undefined;
      if (!ok && opt?.gloss) picked = `“${opt.label}” means “${opt.gloss}”.`;
    } else if (ex.kind === 'tiles' && answer.kind === 'tiles') {
      res = checkTiles(answer.words, ex.accepted, ex.promptLang === 'sl' && !ex.audioOnly ? 'en' : 'sl');
      ok = res.ok;
      correctText = ex.accepted[0];
    } else if (ex.kind === 'speak' && answer.kind === 'spoken') {
      const m = matchSpoken(answer.alts, ex.accepted);
      ok = m.ok;
      correctText = ex.text;
      if (!ok && m.heard) picked = `I heard “${m.heard}”.`;
      if (!ok && speakTries + 1 < SPEAK_TRIES) {
        // not final yet: no mistake counted, just a nudge to try again
        sfx.wrong();
        setMascot('sad');
        setVerdict({ ok: false, correct: correctText, picked, retry: true });
        if (canSay(ex.text)) setTimeout(() => say(ex.text), 650);
        return;
      }
    } else if ((ex.kind === 'type' || ex.kind === 'tiles' || ex.kind === 'number') && answer.kind === 'text') {
      const answerSl = ex.kind === 'number' || (ex.kind === 'type' ? ex.answerLang === 'sl' : ex.promptLang === 'en' || !!ex.audioOnly);
      // Slovenian: a slip that lands on another real form (kava for kavo) is a mistake, not a typo
      res = checkAnswer(answer.value, ex.accepted, answerSl ? { isWord: isSloveneForm } : { lang: 'en' });
      ok = res.ok;
      // several right answers (a "your turn" task, ti/vi): show the one closest to what was written
      correctText = ok ? ex.accepted[0] : closestAnswer(answer.value, ex.accepted, answerSl ? 'sl' : 'en');
    }
    setVerdict({ ok, check: res, correct: correctText, picked, freeMiss: !ok && !practice && !ownHearts && (HEART_FREE.has(lessonId ?? '') || roundFree || ex.kind === 'speak') });
    // Hear the right Slovenian after every answer (it's the sentence you just built, picked or missed).
    const slAnswer =
      ex.kind === 'tiles' ? (ex.promptLang === 'en' || ex.audioOnly ? ex.accepted[0] : null)
      : ex.kind === 'type' ? (ex.answerLang === 'sl' ? ex.accepted[0] : null)
      : ex.kind === 'number' || ex.kind === 'spell' ? ex.accepted[0]
      : ex.kind === 'choice' ? (ex.options.find((o) => o.id === ex.answerId)?.speak ?? null)
      : ex.kind === 'dialogue' || ex.kind === 'gap' || ex.kind === 'gap2' ? ex.answerText
      : null;
    if (slAnswer && canSay(slAnswer)) setTimeout(() => say(slAnswer), ok ? 380 : 650);
    if (ok) registerCorrect(ex.words, !!res && res.ok && !res.exact);
    else registerWrong(ex);
  };

  const finish = useCallback(() => {
    if (test && testUnit) {
      const sum = useGame.getState().passSkipTest(testUnit.id, { correct, mistakes, maxCombo, wordResults });
      if (!sum) return onExit();
      setSummary(sum);
      setPhase('results');
      return;
    }
    const allWords = Array.from(new Set(initial.flatMap((e) => (e.kind === 'teach' && !e.badge ? [e.word.id] : e.words))));
    const sum = completeLesson({ lessonId, correct, total: initial.length, mistakes, maxCombo, words: allWords, wordResults, legendary: legendary ? { passed: true, banked } : undefined, refresh: mode === 'refresh' || undefined });
    setSummary(sum);
    setPhase('results');
  }, [initial, completeLesson, lessonId, correct, mistakes, maxCombo, wordResults, legendary, banked, test, testUnit, onExit, mode]);

  /** Legendary run over (a wrong answer, or quitting): banked XP still counts for the day, streak and quests. */
  const endLegendary = () => {
    if (!banked) return null;
    const practised = Array.from(new Set(queue.slice(0, pos + 1).flatMap((e) => e.words)));
    return completeLesson({ lessonId, correct, total: initial.length, mistakes, maxCombo, words: practised, wordResults, legendary: { passed: false, banked } });
  };
  const fail = () => {
    const sum = endLegendary();
    setFailChest(sum?.newChests.map((c) => c.id) ?? []);
    setPhase('failed');
  };

  const next = () => {
    // one step per exercise: a second quick tap (or one on the sheet as it slides away) never skips the next exercise,
    // and a card or a correction that has only just appeared can't be tapped away unseen
    if (!ex || movedFrom.current === ex.key || performance.now() - shownAt.current < TAP_GUARD_MS) return;
    movedFrom.current = ex.key;
    sfx.tap();
    const free = practice || test || roundFree || HEART_FREE.has(lessonId ?? '') || ex.kind === 'speak';
    const outOfHearts = !free && verdict && !verdict.ok && useGame.getState().hearts <= 0;
    setVerdict(null);
    setAnswer(null);
    if (legendary && verdict && !verdict.ok) return fail();
    if (test && verdict && !verdict.ok && runHearts <= 0) {
      setPhase('failed');
      return;
    }
    // halfway: bank the checkpoint XP and show the slide (once)
    const real = queue.filter((e) => e.kind !== 'say');
    const doneNow = queue.slice(0, pos + 1).filter((e) => e.kind !== 'say').length;
    if (legendary && !banked && verdict?.ok && pos + 1 < queue.length && doneNow >= Math.ceil(real.length / 2)) {
      useGame.getState().bankXp(LEGENDARY.checkpoint);
      setBanked(LEGENDARY.checkpoint);
      setPos((p) => p + 1);
      setPhase('checkpoint');
      return;
    }
    if (outOfHearts) {
      setOverlay('hearts');
      return;
    }
    if (pos + 1 >= queue.length) return finish();
    // Announce the mistake-review round once, the first time a retried exercise comes up
    if (!fixAnnounced && isRetry(queue[pos + 1]) && queue[pos].kind !== 'say') {
      setFixAnnounced(true);
      setQueue((q) => [...q.slice(0, pos + 1), sayItem(FIX_LINES[Math.floor(Math.random() * FIX_LINES.length)], 'fix'), ...q.slice(pos + 1)]);
    }
    setPos((p) => p + 1);
  };

  // Speaking checks itself as soon as the recogniser returns (like Duolingo).
  useEffect(() => {
    if (answer?.kind === 'spoken' && !verdict) check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer]);

  /** "Can't speak now": drop the speaking exercises for an hour. */
  const cantSpeak = () => {
    pauseSpeaking(60);
    dropSpeaking();
  };
  /** Removes this and the remaining speaking exercises from the lesson. */
  const dropSpeaking = () => {
    sfx.tap();
    const rest = queue.filter((e, i) => i > pos && e.kind !== 'speak');
    const nextQueue = [...queue.slice(0, pos), ...rest];
    setQueue(nextQueue);
    setAnswer(null);
    if (pos >= nextQueue.length) finish();
  };

  const cantListen = () => {
    sfx.tap();
    stopSpeech();
    pauseListening();
    // audio matches, chats and spelling don't disappear: they go on with their text shown (the current one too)
    const cur = queue[pos];
    const keep = cur && (cur.kind === 'matchAudio' || isHeard(cur)) ? [withText(cur)] : [];
    const rest = queue.filter((_, i) => i > pos).map(withText).filter((e) => !isAudioOnly(e));
    const nextQueue = [...queue.slice(0, pos), ...keep, ...rest];
    setQueue(nextQueue);
    setAnswer(null);
    if (pos >= nextQueue.length) finish();
  };

  // Keyboard: Enter checks / continues (desktop convenience)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || phase !== 'play' || overlay) return;
      e.preventDefault();
      if (verdict) next();
      else if (ex?.kind === 'teach' || ex?.kind === 'say') next();
      else if (answer) check();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (phase === 'results' && summary) {
    const acc = correct / Math.max(1, correct + mistakes);
    const roundText = !legendary && !test && mode === 'lesson' && lessonId ? roundMessage(useGame.getState().lessons[lessonId], LESSON_BY_ID[lessonId], listenOk()) : null;
    return <Results summary={summary} accuracy={acc} maxCombo={maxCombo} practice={practice} newWords={initial.filter((e) => e.kind === 'teach' && !e.badge).length} legendary={legendary ? { lessonTitle } : undefined} skipTest={test ? testUnit : undefined} heading={resultsText?.heading ?? roundText?.heading} message={resultsText?.message ?? roundText?.message} onDone={onExit} />;
  }

  if (phase === 'checkpoint')
    return (
      <LegendaryCheckpoint
        onContinue={() => {
          sfx.tap();
          setPhase('play');
        }}
      />
    );

  if (phase === 'failed' && test) return <SkipFail unit={testUnit} correct={correct} total={queue.filter((e) => e.kind !== 'say').length} onRetry={() => onRetry?.()} onBack={onExit} />;

  if (phase === 'failed')
    return (
      <>
        <LegendaryFail banked={banked} chests={failChest.length} onRetry={() => onRetry?.()} onBack={onExit} onChest={() => setOpenChest(failChest[0])} />
        <AnimatePresence>
          {openChest && (
            <ChestModal
              chestId={openChest}
              onClose={() => {
                setFailChest((q) => q.filter((id) => id !== openChest));
                setOpenChest(null);
              }}
            />
          )}
        </AnimatePresence>
      </>
    );

  if (phase === 'tip' && tipId) {
    const tip = TIP_BY_ID[tipId];
    return (
      <div className={s.screen}>
        <div className={s.header}>
          <button className={s.close} onClick={onExit} aria-label="Close">
            <CloseIcon size={26} />
          </button>
        </div>
        <div className={s.body}>
          <div className={s.tip}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
              <Zlatko state="talking" size={110} cosmetic={cosmetic} />
              <div>
                <span className={s.tipKicker}>
                  <BookIcon size={18} /> Tip
                </span>
                <h1 className={s.tipTitle}>{tip.title}</h1>
              </div>
            </div>
            <TipView tip={tip} showTitle={false} />
          </div>
        </div>
        <div className={s.footer}>
          <Button
            block
            onClick={() => {
              markTipSeen(tipId);
              setPhase('play');
            }}
          >
            Let's go
          </Button>
        </div>
      </div>
    );
  }

  if (!ex) return null;
  const real = queue.filter((e) => e.kind !== 'say');
  const done = queue.slice(0, pos).filter((e) => e.kind !== 'say').length;
  const progress = done / real.length + (verdict?.ok ? 1 / real.length : 0);
  const retryPhase = isRetry(ex) || (ex.kind === 'say' && ex.mood === 'fix');
  // Bar colour climbs with the streak, like Duolingo: green → gold (6+) → orange (11+). Mistake round is orange.
  const barColor = legendary ? 'gold' : retryPhase || combo >= 11 ? 'ember' : combo >= 6 ? 'gold' : 'alpine';
  const comboInk = { alpine: 'var(--alpine-shadow)', gold: 'var(--gold-shadow)', ember: 'var(--ember-shadow)' }[barColor];
  const locked = !!verdict;
  const exProps = { locked, verdict: verdict ? (verdict.ok ? 'right' : 'wrong') : null, onAnswer: setAnswer, mascot } as const;

  return (
    <div className={s.screen}>
      <div className={s.header}>
        <button className={s.close} onClick={() => setOverlay('quit')} aria-label="Quit lesson">
          <CloseIcon size={26} />
        </button>
        <div className={s.barWrap}>
          {/* "N IN A ROW" rides above the middle of the filled part of the bar */}
          <AnimatePresence>
            {combo >= 2 && !retryPhase && !legendary && (
              <motion.span
                key={combo}
                className={s.comboText}
                style={{ left: `${Math.min(80, Math.max(14, progress * 50))}%`, color: comboInk }}
                initial={{ scale: 0.5, y: 6, opacity: 0 }}
                animate={{ scale: [1.3, 1], y: 0, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                {combo} in a row
              </motion.span>
            )}
          </AnimatePresence>
          {legendary ? <LegendaryBar value={progress} pulse={pulse} banked={!!banked} /> : <ProgressBar value={progress} height={18} color={barColor} pulse={pulse} />}
        </div>
        {test ? (
          <TestHearts hearts={runHearts} lost={lostHeart} />
        ) : legendary ? (
          <span className={s.hearts}>
            <motion.span key={lostHeart} initial={false} animate={lostHeart ? { scale: [1, 0.15, 1.3, 1] } : {}} transition={{ duration: 0.6, times: [0, 0.35, 0.75, 1] }}>
              <HeartIcon size={26} muted={runHearts === 0} />
            </motion.span>
            {runHearts}
          </span>
        ) : !practice && (
          <span className={s.hearts}>
            <motion.span key={lostHeart} initial={false} animate={lostHeart ? { scale: [1, 0.15, 1.3, 1] } : {}} transition={{ duration: 0.6, times: [0, 0.35, 0.75, 1] }}>
              <HeartIcon size={26} muted={hearts === 0} />
            </motion.span>
            {hearts}
          </span>
        )}
      </div>
      <div className={s.comboRow}>
        {ex.review && !verdict && <span className={s.reviewChip}>Review</span>}
        {ex.fresh && !verdict && !isRetry(ex) && <span className={s.freshChip}>New sentence</span>}
        {isRetry(ex) && <span className={s.mistakeChip}>Previous mistake</span>}
      </div>

      <div className={s.body}>
        <HintsOn.Provider value={!ownHearts}>
        <AnimatePresence mode="wait">
          <motion.div key={ex.key} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.22 }}>
            {ex.kind === 'teach' && <TeachEx ex={ex} />}
            {ex.kind === 'say' && <PeekEx ex={ex} />}
            {ex.kind === 'choice' && <ChoiceEx ex={ex} {...exProps} />}
            {ex.kind === 'listen' && <ListenEx ex={ex} {...exProps} />}
            {ex.kind === 'speak' && <SpeakEx ex={ex} {...exProps} onUnavailable={() => setSpeakDead(true)} />}
            {ex.kind === 'tiles' && <TilesEx ex={ex} {...exProps} />}
            {ex.kind === 'type' && <TypeEx ex={ex} {...exProps} />}
            {ex.kind === 'dialogue' && <DialogueEx ex={ex} {...exProps} />}
            {(ex.kind === 'gap' || ex.kind === 'gap2') && <GapEx ex={ex} {...exProps} />}
            {ex.kind === 'number' && <NumberEx ex={ex} {...exProps} />}
            {ex.kind === 'judge' && <JudgeEx ex={ex} {...exProps} />}
            {ex.kind === 'spell' && <SpellEx ex={ex} {...exProps} />}
            {(ex.kind === 'match' || ex.kind === 'matchAudio') && (
              <MatchEx
                ex={ex}
                onMistake={(id) => markWords([id], 'hard')}
                onDone={() => {
                  setVerdict({ ok: true, correct: '' });
                  registerCorrect([]);
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
        </HintsOn.Provider>
      </div>

      <div className={s.footer}>
        {ex.kind === 'teach' || ex.kind === 'say' ? (
          <Button block onClick={next}>
            Continue
          </Button>
        ) : ex.kind === 'match' || ex.kind === 'matchAudio' ? (
          <div className={s.footerStack}>
            {ex.kind === 'matchAudio' && !verdict && (
              <Button block variant="ghost" onClick={cantListen}>
                Can't listen now
              </Button>
            )}
            <Button block disabled>
              Match all pairs
            </Button>
          </div>
        ) : (
          <div className={s.footerStack}>
            {ex.kind === 'speak' && !verdict && !speakDead && (
              <Button block variant="ghost" onClick={cantSpeak}>
                Can't speak now
              </Button>
            )}
            {isAudioOnly(ex) && !verdict && (
              <Button block variant="ghost" onClick={cantListen}>
                Can't listen now
              </Button>
            )}
            {ex.kind === 'speak' && speakDead ? (
              // recognition can't run on this device: move on (speaking is hidden from now on, no heart lost)
              <Button block onClick={dropSpeaking}>
                Continue
              </Button>
            ) : (
              <Button block variant="success" disabled={!answer} onClick={check} silent>
                Check
              </Button>
            )}
          </div>
        )}
      </div>

      <AnimatePresence>
        {verdict && (
          <motion.div
            className={`${s.sheet} ${verdict.ok ? s.sheetRight : s.sheetWrong}`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            <div className={s.sheetHead}>
              <motion.span className={s.sheetBadge} initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14, delay: 0.05 }}>
                {verdict.ok ? <CheckIcon size={28} color="var(--alpine)" /> : <CloseIcon size={24} color="var(--poppy)" />}
              </motion.span>
              <div>
                <div className={s.sheetTitle}>{verdict.ok ? praise[0] : verdict.retry ? 'Almost!' : 'Not quite'}</div>
                {verdict.ok && (
                  <div style={{ fontWeight: 800, color: '#1b7a3b', fontSize: 14 }}>
                    {ex.kind === 'number' ? (verdict.check?.ok && !verdict.check.exact ? `${ex.display} = ${ex.en}` : `${ex.display} = ${verdict.correct} (${ex.en})`) : showMeaning(ex.meaning, verdict.correct) ? `Meaning: ${ex.meaning}` : praise[1]}
                  </div>
                )}
              </div>
              <button
                className={s.sheetReport}
                aria-label="Report a problem with this exercise"
                onClick={() => {
                  sfx.tap();
                  const kind = verdict.ok ? 'bug' : 'slovenian';
                  const text = describeExercise(ex, answer, verdict.correct, lessonId);
                  openFeedback(kind, { title: `${kind === 'slovenian' ? 'Slovenian' : 'Bug'}: ${lessonId ?? 'practice'} ${ex.kind}`, fields: { exercise: text } });
                }}
              >
                <FlagIcon size={20} />
              </button>
              <div className={s.sheetMascot}>
                <Zlatko state={verdict.ok ? 'happy' : 'sad'} size={84} cosmetic={cosmetic} />
              </div>
            </div>
            {verdict.ok && verdict.check && verdict.check.ok && !verdict.check.exact && (
              <p className={s.sheetText}>
                {verdict.check.note === 'accents' ? 'Watch the accents: ' : 'Small typo, it’s '}
                <b>{verdict.check.expected}</b>
              </p>
            )}
            {!verdict.ok && verdict.correct && (
              <>
                <p className={s.sheetLabel}>{verdict.retry ? `Listen, then say it again (${SPEAK_TRIES - 1 - speakTries} ${SPEAK_TRIES - 1 - speakTries === 1 ? 'try' : 'tries'} left):` : 'Correct answer:'}</p>
                <p className={s.sheetText}>{verdict.correct}</p>
                {showMeaning(ex.meaning, verdict.correct) && <p className={s.sheetHint}>Meaning: {ex.meaning}</p>}
                {verdict.picked && <p className={s.sheetHint}>{verdict.picked}</p>}
                {legendary && <p className={s.sheetHint}>That was the run's only heart.</p>}
                {test && <p className={s.sheetHint}>{runHearts > 0 ? `${runHearts} test ${runHearts === 1 ? 'heart' : 'hearts'} left. Your own hearts are safe.` : 'That was the last test heart. Your own hearts are safe.'}</p>}
                {verdict.freeMiss && <p className={s.sheetHint}>{ex.kind === 'speak' ? 'No heart lost. Speaking mistakes are always free.' : roundFree ? 'No heart lost. Practice rounds are free.' : 'No heart lost. Mistakes are free in your first lessons.'}</p>}
              </>
            )}
            {!verdict.ok && !verdict.correct && <p className={s.sheetText}>You'll see this one again.</p>}
            {verdict.ok && (!verdict.check || (verdict.check.ok && verdict.check.exact)) && <div style={{ height: 8 }} />}
            {verdict.retry ? (
              <div className={s.footerStack}>
                <Button
                  block
                  variant="danger"
                  onClick={() => {
                    setSpeakTries((n) => n + 1);
                    setVerdict(null);
                    setAnswer(null);
                    setMascot('idle');
                  }}
                >
                  Try again
                </Button>
                <Button
                  block
                  variant="ghost"
                  onClick={() => {
                    registerWrong(ex);
                    next();
                  }}
                >
                  Skip
                </Button>
              </div>
            ) : (
              <Button block variant={verdict.ok ? 'success' : 'danger'} onClick={next} silent>
                {verdict.ok ? 'Continue' : 'Got it'}
              </Button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {overlay && (
          <motion.div className={s.overlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className={s.modal} initial={{ y: 300 }} animate={{ y: 0 }} exit={{ y: 300 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
              {overlay === 'quit' ? (
                <>
                  <Zlatko state="sad" size={120} cosmetic={cosmetic} />
                  <h2 className={s.modalTitle}>Wait, don't go!</h2>
                  <p className={s.modalText}>
                    {legendary ? (banked ? `You'll keep the ${banked} XP you banked, but the run ends here.` : 'The run ends here. Tries are unlimited, so come back any time.') : test ? 'The test ends here. Nothing is lost, and you can take it again any time.' : "You'll lose your progress in this lesson."}
                  </p>
                  <Button block onClick={() => setOverlay(null)}>
                    Keep learning
                  </Button>
                  <Button
                    block
                    variant="ghost"
                    onClick={() => {
                      if (legendary) endLegendary();
                      onExit();
                    }}
                  >
                    {legendary ? 'End run' : test ? 'End test' : 'End lesson'}
                  </Button>
                </>
              ) : (
                <>
                  <Zlatko state="worried" size={120} cosmetic={cosmetic} />
                  <h2 className={s.modalTitle}>Out of hearts</h2>
                  <p className={s.modalText}>Hearts refill over time, or win one back right now by practising words you know.</p>
                  <Button block variant="sea" onClick={() => navigate('/practice')}>
                    Practice to refill
                  </Button>
                  <Button block variant="ghost" onClick={onExit}>
                    Back to the map
                  </Button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
