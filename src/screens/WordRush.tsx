/**
 * Word rush (feature 5): match pairs against a countdown ring, 3 rounds (90 / 75 / 60 s).
 * The board stays full: every matched pair is replaced by a new one. A miss costs 2 seconds; no hearts.
 * Game rules live in src/lib/rush.ts.
 */
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGame, type LessonSummary } from '../store/game';
import { VOCAB_BY_ID } from '../content/vocab';
import {
  isCleared,
  isOver,
  matchPair,
  newBoard,
  onMatch,
  onMiss,
  roundMs,
  rushPool,
  rushXp,
  RUSH_MIN_WORDS,
  RUSH_ROUNDS,
  secondsShown,
  startRound,
  summarize,
  tick,
  timeLeftMs,
  weightedOrder,
  type Board,
  type RoundState,
  type RushBest,
  type RushResult,
  type RushWord,
} from '../lib/rush';
import { Zlatko, type ZlatkoState } from '../characters/Zlatko';
import { Button } from '../components/ui/Button';
import { Confetti } from '../components/Confetti';
import { CloseIcon, XpIcon } from '../components/icons';
import { Odometer, Results } from '../lesson/Results';
import { sfx } from '../lib/sound';
import { listenOk, say, stopSpeech } from '../lib/speech';
import { navigate } from '../lib/router';
import s from './WordRush.module.css';

/** Outer shell: "Play again" remounts the game for a clean start. */
export default function WordRush() {
  const [game, setGame] = useState(0);
  const pool = useMemo(() => rushPool(useGame.getState().srs, VOCAB_BY_ID), []);
  useEffect(() => {
    if (pool.length < RUSH_MIN_WORDS) navigate('/practice');
  }, [pool.length]);
  if (pool.length < RUSH_MIN_WORDS) return null;
  return <RushGame key={game} pool={pool} skipIntro={game > 0} onAgain={() => setGame((n) => n + 1)} />;
}

type Phase = 'intro' | 'countdown' | 'play' | 'between' | 'results' | 'extras';

interface Outcome {
  res: RushResult;
  summary: LessonSummary | null;
  newBest: boolean;
  prevBest?: RushBest;
}

function RushGame({ pool, skipIntro, onAgain }: { pool: RushWord[]; skipIntro: boolean; onAgain: () => void }) {
  const words = useMemo(() => Object.fromEntries(pool.map((w) => [w.id, w])), [pool]);
  const freshBoard = useCallback(() => newBoard(weightedOrder(pool.map((w) => w.id), useGame.getState().srs, new Date()), words), [pool, words]);

  const [phase, setPhase] = useState<Phase>(skipIntro ? 'countdown' : 'intro');
  const [round, setRound] = useState<RoundState>(() => startRound(0));
  const [done, setDone] = useState<RoundState[]>([]);
  const [board, setBoard] = useState<Board>(freshBoard);
  const [selL, setSelL] = useState<string | null>(null);
  const [selR, setSelR] = useState<string | null>(null);
  const [flash, setFlash] = useState<string[]>([]); // just matched: green for a moment, then replaced
  const [bad, setBad] = useState<[string, string] | null>(null);
  const [penalties, setPenalties] = useState(0); // key for the "−2" pop
  const [mood, setMood] = useState<{ state: ZlatkoState; until: number } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const finished = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    stopSpeech();
  }, []);

  // the clock: rAF while playing (big gaps are capped in `tick`, so a locked phone doesn't eat the round)
  useEffect(() => {
    if (phase !== 'play') return;
    let raf = 0;
    let last = performance.now();
    const step = (t: number) => {
      const dt = t - last;
      last = t;
      setRound((r) => tick(r, dt));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // dev only: end the current round now (screenshot scripts use it instead of waiting 90 s)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __rushTimeUp?: () => void };
    w.__rushTimeUp = () => setRound((r) => ({ ...r, elapsedMs: roundMs(r.round) }));
    return () => void delete w.__rushTimeUp;
  }, []);

  // last five seconds tick
  const secs = secondsShown(round);
  useEffect(() => {
    if (phase === 'play' && secs > 0 && secs <= 5) sfx.tick();
  }, [secs, phase]);

  // round over
  useEffect(() => {
    if (phase !== 'play' || !isOver(round)) return;
    stopSpeech();
    setSelL(null);
    setSelR(null);
    setBad(null);
    const all = [...done, round];
    setDone(all);
    if (isCleared(round) && round.round < RUSH_ROUNDS.length - 1) {
      sfx.levelUp();
      setPhase('between');
      return;
    }
    if (finished.current) return;
    finished.current = true;
    const res = summarize(all);
    const out = useGame.getState().finishRush(res);
    setOutcome({ res, ...out });
    setPhase('results');
  }, [round, phase, done]);

  const react = (state: ZlatkoState, ms: number) => setMood({ state, until: Date.now() + ms });

  const resolve = (l: string, r: string) => {
    setSelL(null);
    setSelR(null);
    if (l === r) {
      const combo = round.combo + 1;
      sfx.combo(combo);
      setRound((x) => onMatch(x));
      setFlash((f) => [...f, l]);
      react('happy', 700);
      later(() => {
        setBoard((b) => matchPair(b, l, words));
        setFlash((f) => f.filter((x) => x !== l));
      }, 230);
    } else {
      sfx.wrong();
      setRound((x) => onMiss(x));
      setBad([l, r]);
      setPenalties((n) => n + 1);
      react('sad', 800);
      later(() => setBad(null), 420);
    }
  };

  const tap = (side: 'L' | 'R', id: string) => {
    if (phase !== 'play' || bad || flash.includes(id)) return;
    if (side === 'L') {
      if (listenOk()) say(words[id].sl);
      const next = selL === id ? null : id;
      sfx.select();
      if (next && selR) resolve(next, selR);
      else setSelL(next);
    } else {
      const next = selR === id ? null : id;
      sfx.select();
      if (next && selL) resolve(selL, next);
      else setSelR(next);
    }
  };

  const nextRound = () => {
    setRound(startRound(round.round + 1));
    setBoard(freshBoard());
    setFlash([]);
    setPhase('countdown');
  };

  if (phase === 'intro') return <Intro onStart={() => setPhase('countdown')} />;
  if (phase === 'between') return <Between cleared={done[done.length - 1]} onGo={nextRound} />;
  if (phase === 'results' && outcome)
    return (
      <RushResults
        outcome={outcome}
        onAgain={onAgain}
        onContinue={() => {
          if (outcome.summary) setPhase('extras');
          else navigate('/practice');
        }}
      />
    );
  if (phase === 'extras' && outcome?.summary)
    return (
      <Results summary={outcome.summary} accuracy={1} maxCombo={outcome.res.bestCombo} practice extrasOnly onDone={() => navigate('/practice')} />
    );

  const spec = RUSH_ROUNDS[round.round];
  const zState: ZlatkoState = mood && mood.until > Date.now() ? mood.state : !isCleared(round) && secs <= 10 ? 'worried' : 'idle';
  const cell = (side: 'L' | 'R', id: string | null, i: number) => {
    if (!id) return <div key={side + i} className={s.slot} />;
    const w = words[id];
    const isFlash = flash.includes(id);
    const isBad = bad && (side === 'L' ? bad[0] === id : bad[1] === id);
    const isSel = side === 'L' ? selL === id : selR === id;
    return (
      <div key={side + i} className={s.slot}>
        <AnimatePresence initial={false}>
          <motion.button
            key={id}
            className={`${s.card} ${side === 'L' ? s.sl : ''} ${isFlash ? s.right : isBad ? s.wrong : isSel ? s.sel : ''}`}
            initial={{ opacity: 0, x: side === 'L' ? -28 : 28, scale: 0.92 }}
            animate={isBad ? { opacity: 1, scale: 1, x: [0, -6, 6, -4, 4, 0] } : { opacity: 1, x: 0, scale: isFlash ? [1, 1.06, 1] : 1 }}
            exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.15 } }}
            transition={{ type: 'spring', stiffness: 520, damping: 30 }}
            disabled={phase !== 'play'}
            onClick={() => tap(side, id)}
            aria-pressed={isSel}
            data-id={id}
            data-side={side}
            lang={side === 'L' ? 'sl' : 'en'}
          >
            {side === 'L' ? w.sl : w.en}
          </motion.button>
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className={s.screen}>
      <div className={s.header}>
        <button className={s.close} onClick={() => navigate('/practice')} aria-label="Quit Word rush">
          <CloseIcon size={26} />
        </button>
        <div className={s.pips} aria-label={`Round ${round.round + 1} of ${RUSH_ROUNDS.length}`}>
          {RUSH_ROUNDS.map((_, i) => (
            <span key={i} className={i < round.round ? s.pipDone : i === round.round ? s.pipNow : s.pip} />
          ))}
        </div>
        <span className={s.roundLabel}>Round {round.round + 1}</span>
      </div>

      <div className={s.hud}>
        <div className={s.hudSide}>
          <Zlatko state={zState} size={86} />
        </div>
        <TimerRing round={round} penalties={penalties} />
        <div className={s.hudSide}>
          <Target matches={round.matches} target={spec.target} />
        </div>
      </div>

      <div className={s.board}>
        <div className={s.col}>{board.left.map((id, i) => cell('L', id, i))}</div>
        <div className={s.col}>{board.right.map((id, i) => cell('R', id, i))}</div>
        <AnimatePresence>{phase === 'countdown' && <Countdown key={round.round} round={round.round} onDone={() => setPhase('play')} />}</AnimatePresence>
      </div>
    </div>
  );
}

/* ───────────── countdown ring ───────────── */

function TimerRing({ round, penalties }: { round: RoundState; penalties: number }) {
  const size = 132;
  const stroke = 13;
  const rad = (size - stroke) / 2;
  const circ = 2 * Math.PI * rad;
  const left = timeLeftMs(round);
  const frac = left / roundMs(round.round);
  const secs = secondsShown(round);
  const color = secs <= 5 ? 'var(--poppy)' : secs <= 15 ? 'var(--ember)' : 'var(--soca)';
  return (
    <div className={s.ring} role="timer" aria-label={`${secs} seconds left`}>
      <motion.svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        key={penalties}
        animate={penalties ? { scale: [1, 0.92, 1.04, 1] } : {}}
        transition={{ duration: 0.4 }}
      >
        <circle cx={size / 2} cy={size / 2} r={rad} fill="#fff" stroke="var(--line)" strokeWidth={stroke} />
        {/* red flash on a miss */}
        {penalties > 0 && (
          <motion.circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke="var(--poppy)" strokeWidth={stroke} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.6 }} />
        )}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={rad}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - frac)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </motion.svg>
      <div className={s.ringText}>
        <span className={s.secs} style={{ color: secs <= 5 ? 'var(--poppy)' : undefined }}>
          {secs}
        </span>
        <span className={s.secLabel}>sec</span>
      </div>
      <AnimatePresence>
        {round.combo >= 2 && (
          <motion.span key={round.combo} className={s.combo} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: [1.35, 1], opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ duration: 0.25 }}>
            ×{round.combo}
          </motion.span>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {penalties > 0 && (
          <motion.span key={penalties} className={s.penalty} initial={{ opacity: 0, y: 6, scale: 0.6 }} animate={{ opacity: [0, 1, 1, 0], y: -26, scale: 1.1 }} transition={{ duration: 0.9, times: [0, 0.15, 0.7, 1] }}>
            −2
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

function Target({ matches, target }: { matches: number; target: number }) {
  const cleared = matches >= target;
  return (
    <div className={`${s.target} ${cleared ? s.targetDone : ''}`} aria-label={`${matches} of ${target} matches`}>
      <motion.b key={matches} initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }}>
        {matches}
        {!cleared && <small>/{target}</small>}
      </motion.b>
      <span>{cleared ? 'Cleared!' : 'matches'}</span>
      <i className={s.targetBar}>
        <motion.i animate={{ width: `${Math.min(1, matches / target) * 100}%` }} transition={{ type: 'spring', stiffness: 260, damping: 16 }} />
      </i>
    </div>
  );
}

function Countdown({ round, onDone }: { round: number; onDone: () => void }) {
  const [n, setN] = useState(3);
  const cb = useRef(onDone);
  cb.current = onDone;
  useEffect(() => {
    if (n === 0) {
      const t = setTimeout(() => cb.current(), 380);
      return () => clearTimeout(t);
    }
    sfx.tick();
    const t = setTimeout(() => setN(n - 1), 520);
    return () => clearTimeout(t);
  }, [n]);
  useEffect(() => {
    if (n === 0) sfx.pop();
  }, [n]);
  return (
    <motion.div className={s.countdown} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
      <span className={s.countKicker}>
        Round {round + 1} · {RUSH_ROUNDS[round].seconds} s · {RUSH_ROUNDS[round].target} matches
      </span>
      <motion.span key={n} className={s.countNum} initial={{ scale: 1.8, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 20 }}>
        {n || 'Go!'}
      </motion.span>
    </motion.div>
  );
}

/* ───────────── intro, between rounds, results ───────────── */

function RoundMedals({ upTo = 3, active }: { upTo?: number; active?: number }) {
  return (
    <div className={s.medals}>
      {RUSH_ROUNDS.slice(0, upTo).map((r, i) => (
        <div key={i} className={`${s.medal} ${active === i ? s.medalNow : ''}`}>
          <span className={s.medalRing}>
            <b>{r.seconds}</b>
            <small>sec</small>
          </span>
          <span className={s.medalText}>{r.target} matches</span>
          <span className={s.medalXp}>+{r.xp} XP</span>
        </div>
      ))}
    </div>
  );
}

function Intro({ onStart }: { onStart: () => void }) {
  const best = useGame((g) => g.rushBest);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  return (
    <div className={s.page}>
      <button className={s.close} onClick={() => navigate('/practice')} aria-label="Back to practice">
        <CloseIcon size={26} />
      </button>
      <div className={s.pageTop}>
        <Zlatko state="talking" size={150} cosmetic={cosmetic} />
        <p className={s.kicker}>Practice game</p>
        <h1 className={s.title}>Word rush</h1>
        <p className={s.text}>Match Slovenian to English before the ring runs out. New pairs keep coming. A wrong match costs 2 seconds.</p>
        <RoundMedals />
        {best && best.matches > 0 && (
          <p className={s.best}>
            Your best: {best.rounds} round{best.rounds === 1 ? '' : 's'} · {best.matches} matches
          </p>
        )}
      </div>
      <div className={s.actions}>
        <Button block onClick={onStart}>
          Start
        </Button>
      </div>
    </div>
  );
}

function Between({ cleared, onGo }: { cleared: RoundState; onGo: () => void }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const next = cleared.round + 1;
  return (
    <div className={s.page}>
      <Confetti count={30} originY={0.3} />
      <div className={s.pageTop}>
        <motion.div initial={{ scale: 0.4, y: 40 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
          <Zlatko state="celebrate" size={160} cosmetic={cosmetic} />
        </motion.div>
        <p className={s.kicker}>
          Round {cleared.round + 1} cleared · +{RUSH_ROUNDS[cleared.round].xp} XP
        </p>
        <motion.h1 className={s.bigTitle} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.2, type: 'spring', stiffness: 360, damping: 14 }}>
          Round {next + 1}!
        </motion.h1>
        <p className={s.text}>
          {cleared.matches} matches{cleared.bestCombo >= 3 ? `, best combo ×${cleared.bestCombo}` : ''}. Faster now!
        </p>
        <RoundMedals active={next} />
      </div>
      <div className={s.actions}>
        <Button block onClick={onGo}>
          Go!
        </Button>
      </div>
    </div>
  );
}

function RushResults({ outcome, onAgain, onContinue }: { outcome: Outcome; onAgain: () => void; onContinue: () => void }) {
  const { res, newBest } = outcome;
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const xp = rushXp(res.roundsCleared);
  const all = res.roundsCleared === RUSH_ROUNDS.length;
  useEffect(() => {
    if (res.roundsCleared) sfx.complete();
  }, [res.roundsCleared]);
  const failedTarget = RUSH_ROUNDS[Math.min(res.roundsCleared, RUSH_ROUNDS.length - 1)].target;
  const title = all ? 'All rounds cleared!' : res.roundsCleared ? `${res.roundsCleared} round${res.roundsCleared === 1 ? '' : 's'} cleared!` : 'So close!';
  const text = all
    ? 'Three rounds against the clock. Zlatko is impressed.'
    : `Round ${res.roundsCleared + 1} needed ${failedTarget} matches. Have another go?`;

  return (
    <div className={s.page}>
      {(all || newBest) && <Confetti count={all ? 56 : 30} originY={0.25} />}
      <div className={s.pageTop}>
        <Zlatko state={all ? 'celebrate' : res.roundsCleared ? 'happy' : 'sad'} size={150} cosmetic={cosmetic} />
        <AnimatePresence>
          {newBest && (
            <motion.span className={s.newBest} initial={{ scale: 0, rotate: -8 }} animate={{ scale: 1, rotate: -3 }} transition={{ delay: 0.5, type: 'spring', stiffness: 420, damping: 11 }}>
              New best!
            </motion.span>
          )}
        </AnimatePresence>
        <h1 className={s.title}>{title}</h1>
        <p className={s.text}>{text}</p>
      </div>
      <div className={s.stats}>
        <Stat label="Rounds" delay={0.3}>
          <Odometer value={res.roundsCleared} delay={0.5} suffix={`/${RUSH_ROUNDS.length}`} />
        </Stat>
        <Stat label="Matches" delay={0.4}>
          <Odometer value={res.matches} delay={0.6} />
        </Stat>
        <Stat label="Best combo" delay={0.5}>
          <Odometer value={res.bestCombo} delay={0.7} />
        </Stat>
        <Stat label="XP" tone="gold" delay={0.6} icon={<XpIcon size={22} />}>
          <Odometer value={xp} delay={0.8} />
        </Stat>
      </div>
      <div className={s.actions}>
        <Button block onClick={onContinue}>
          Continue
        </Button>
        <Button block variant="white" onClick={onAgain}>
          Play again
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, tone, icon, delay, children }: { label: string; tone?: 'gold'; icon?: React.ReactNode; delay: number; children: React.ReactNode }) {
  return (
    <motion.div className={`${s.stat} ${tone === 'gold' ? s.statGold : ''}`} initial={{ opacity: 0, y: 24, scale: 0.85 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay, type: 'spring', stiffness: 300, damping: 18 }}>
      <span className={s.statLabel}>{label}</span>
      <span className={s.statValue}>
        {icon}
        {children}
      </span>
    </motion.div>
  );
}
