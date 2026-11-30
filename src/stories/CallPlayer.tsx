/**
 * A phone call with a cast member (content/calls.ts, rules in ./call.ts).
 *   ringing (portrait, synthesised ringtone, Answer / Later) → the call: the caller says a line in their own
 *   voice while their face lip-syncs, then you tap one of 3 replies. An off reply gets "Kaj?" and a confused
 *   face, and you try again (no red X, no hearts). → "Call ended" → results (XP, words into SRS) → transcript.
 * Without audio (no clips, no device voice) lines are shown for a reading time instead.
 */
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CALL_BY_ID, callLines, type Call, type CallBeat } from '../content/calls';
import type { Mood } from '../content/stories';
import { CAST } from '../characters/names';
import { HeadAvatar } from '../characters/HeadAvatar';
import { Button } from '../components/ui/Button';
import { CheckIcon, CloseIcon } from '../components/icons';
import { Results } from '../lesson/Results';
import { hasAudio, say, stopSpeech, type VoiceId } from '../lib/speech';
import { sfx } from '../lib/sound';
import { useGame, type LessonSummary } from '../store/game';
import { useSpeakingVoice } from './useSpeakingVoice';
import { SoundBars } from './RadioStudio';
import { PhoneGlyph } from './glyphs';
import { advance, answer, callAccuracy, clock, hashSeed, isOver, replyCount, replyOrder, startCall, type CallState } from './call';
import s from './Call.module.css';

type Phase = 'ringing' | 'call' | 'ended';
type Reply = Extract<CallBeat, { t: 'reply' }>;

export function CallPlayer({ callId, onExit }: { callId: string; onExit: () => void }) {
  const call = CALL_BY_ID[callId];
  const who = call.cast;
  const name = CAST[who].name;
  const completeLesson = useGame((g) => g.completeLesson);
  const audioOn = useMemo(() => hasAudio(), []);
  const speaking = useSpeakingVoice();

  const [phase, setPhase] = useState<Phase>('ringing');
  const [st, setSt] = useState<CallState>(startCall);
  const [busy, setBusy] = useState(false); // someone is talking: replies wait
  const [caption, setCaption] = useState<{ sl: string; en: string; mood?: Mood } | null>(null);
  const [showEn, setShowEn] = useState(false);
  const [mine, setMine] = useState<string | null>(null); // the reply you just said
  const [confused, setConfused] = useState<{ sl: string; en: string } | null>(null);
  const [lastMood, setLastMood] = useState<Mood>('neutral');
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [endedAt, setEndedAt] = useState(0);
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  const [transcript, setTranscript] = useState(false);

  const run = useRef(0);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timers.current.push(t);
  };
  const stopAll = useCallback(() => {
    run.current++;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopSpeech();
  }, []);
  useEffect(() => stopAll, [stopAll]);

  /* ───── ringing: the tone every 2.4 s until answered ───── */
  useEffect(() => {
    if (phase !== 'ringing') return;
    sfx.ring();
    const t = window.setInterval(() => sfx.ring(), 2400);
    return () => clearInterval(t);
  }, [phase]);

  /* ───── the call clock ───── */
  useEffect(() => {
    if (phase !== 'call') return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [phase]);

  /** Speaks a line in a voice; without audio, waits a reading time. */
  const speak = (text: string, voice: VoiceId, token: number, done: () => void) => {
    if (!audioOn) return later(() => run.current === token && done(), Math.max(1500, text.length * 60));
    say(text, false, voice, () => run.current === token && done());
  };

  /** Plays from a state: caller lines one after another, then waits on a reply (or ends the call). */
  const runFrom = (state: CallState) => {
    const token = run.current;
    setSt(state);
    if (isOver(call, state)) {
      setBusy(false);
      later(() => {
        if (run.current !== token) return;
        sfx.hangup();
        setEndedAt(Date.now());
        setPhase('ended');
      }, 500);
      return;
    }
    const b = call.beats[state.idx];
    if (b.t === 'reply') {
      setBusy(false);
      return;
    }
    setBusy(true);
    setMine(null);
    setShowEn(false);
    setCaption({ sl: b.sl, en: b.en, mood: b.mood });
    speak(b.sl, who, token, () => {
      setLastMood(b.mood ?? 'neutral');
      later(() => run.current === token && runFrom(advance(call, state)), 550);
    });
  };

  const accept = () => {
    sfx.pickup();
    const t = Date.now();
    setStartedAt(t);
    setNow(t);
    setPhase('call');
    const token = run.current;
    later(() => run.current === token && runFrom(startCall()), 700);
  };

  const decline = () => {
    sfx.tap();
    stopAll();
    onExit();
  };

  const hangUp = () => {
    sfx.hangup();
    stopAll();
    onExit();
  };

  const pick = (option: string) => {
    if (busy) return;
    const res = answer(call, st, option);
    const token = run.current;
    setBusy(true);
    if (res.ok) {
      sfx.correct();
      setSt(res.state);
      setMine(option);
      setConfused(null);
      speak(option, 'narrator', token, () => later(() => run.current === token && runFrom(res.state), 350));
    } else {
      sfx.pop();
      setSt(res.state);
      setConfused(res.react);
      later(() => {
        if (run.current !== token) return;
        speak(res.react.sl, who, token, () =>
          later(() => {
            if (run.current !== token) return;
            setConfused(null);
            setBusy(false);
          }, 450),
        );
      }, 250);
    }
  };

  const finish = () => {
    sfx.tap();
    stopAll();
    const n = replyCount(call);
    setSummary(completeLesson({ lessonId: call.id, correct: n, total: n, mistakes: st.mistakes, maxCombo: 0, words: call.words, wordResults: {} }));
  };

  const beat = call.beats[st.idx];
  const asking = phase === 'call' && beat?.t === 'reply';
  const callerTalking = speaking === who;
  const elapsed = (phase === 'ended' ? endedAt : now) - startedAt;
  const mood: Mood = confused ? 'sad' : callerTalking ? 'talking' : phase === 'ended' ? 'happy' : lastMood;

  if (summary)
    return (
      <div className={s.screen} data-phase="results">
        <Results
          summary={summary}
          accuracy={callAccuracy(call, st.mistakes)}
          maxCombo={0}
          practice={false}
          heading="Nice call!"
          message={`You talked with ${name} for ${clock(elapsed / 1000)}. ${st.mistakes === 0 ? 'Every reply fitted first time!' : 'A "Kaj?" or two, and you got there.'}`}
          secondary={{ label: 'View transcript', onClick: () => (sfx.tap(), setTranscript(true)) }}
          onDone={onExit}
        />
        <AnimatePresence>{transcript && <Transcript call={call} onClose={() => (stopSpeech(), setTranscript(false))} />}</AnimatePresence>
      </div>
    );

  return (
    <div className={`${s.screen} ${s.dark}`} data-phase={phase}>
      {phase === 'ringing' ? (
        <Ringing call={call} onAccept={accept} onDecline={decline} />
      ) : (
        <>
          <div className={s.callTop}>
            <p className={s.kicker}>Slovingo call</p>
            <h1 className={s.callName}>{name}</h1>
            <p className={s.timer} data-testid="call-clock">
              {phase === 'ended' ? `Call ended · ${clock(elapsed / 1000)}` : clock(elapsed / 1000)}
            </p>
          </div>

          <motion.div className={s.portraitWrap} animate={{ scale: asking ? 0.8 : 1, y: asking ? -10 : 0 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
            <Portrait who={who} mood={mood} speaking={callerTalking && !confused} size={196} confused={!!confused} />
            <span className={s.bars}>
              <SoundBars on={callerTalking} plain />
            </span>
            <AnimatePresence>
              {confused && (
                <motion.span
                  key="huh"
                  className={s.huh}
                  data-testid="call-confused"
                  initial={{ scale: 0, rotate: -20, opacity: 0 }}
                  animate={{ scale: 1, rotate: 8, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 16 }}
                >
                  ?
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>

          <div className={`${s.captionArea} ${asking ? s.captionTop : ''}`}>
            <AnimatePresence mode="wait">
              {phase === 'ended' ? (
                <EndCard key="end" replies={replyCount(call)} retries={st.mistakes} time={clock(elapsed / 1000)} />
              ) : confused ? (
                <Bubble key={'c' + st.mistakes} sl={confused.sl} en={confused.en} showEn confused />
              ) : mine ? (
                <Bubble key={'m' + st.idx} sl={mine} mine />
              ) : caption && phase === 'call' ? (
                <Bubble key={'l' + caption.sl} sl={caption.sl} en={caption.en} showEn={showEn} onTap={() => (sfx.tap(), setShowEn((v) => !v))} />
              ) : null}
            </AnimatePresence>
          </div>

          <AnimatePresence>
            {asking && beat.t === 'reply' && (
              <ReplySheet key={st.idx} beat={beat} seed={hashSeed(call.id) + st.idx} tried={st.tried[st.idx] ?? []} disabled={busy} onPick={pick} />
            )}
          </AnimatePresence>

          <div className={s.footer}>
            {phase === 'ended' ? (
              <motion.div className={s.endBox} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                <Button block variant="success" onClick={finish} silent>
                  Continue
                </Button>
              </motion.div>
            ) : (
              <button className={s.hangup} onClick={hangUp} aria-label="Hang up">
                <PhoneGlyph down />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ───────────── pieces ───────────── */

function Portrait({ who, mood, speaking, size, confused }: { who: Call['cast']; mood: Mood; speaking: boolean; size: number; confused?: boolean }) {
  return (
    <motion.span className={s.portrait} style={{ width: size, height: size }} animate={{ rotate: confused ? -8 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
      <HeadAvatar who={who} mood={mood} speaking={speaking} size={size} />
    </motion.span>
  );
}

function Ringing({ call, onAccept, onDecline }: { call: Call; onAccept: () => void; onDecline: () => void }) {
  const c = CAST[call.cast];
  return (
    <div className={s.ringing}>
      <div className={s.callTop}>
        <p className={s.kicker}>Incoming call</p>
        <h1 className={s.callName}>{c.name}</h1>
        <p className={s.role}>{c.role}</p>
      </div>
      <div className={s.ringStage}>
        {[0, 1].map((i) => (
          <motion.span
            key={i}
            className={s.ripple}
            initial={{ scale: 0.9, opacity: 0.55 }}
            animate={{ scale: 1.55, opacity: 0 }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 1.2, ease: 'easeOut' }}
          />
        ))}
        <motion.span animate={{ rotate: [0, -3, 3, -3, 3, 0, 0, 0] }} transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 1.2 }}>
          <Portrait who={call.cast} mood="happy" speaking={false} size={196} />
        </motion.span>
      </div>
      <div className={s.topic}>
        <b>{call.title}</b>
        <span>{call.blurb}</span>
      </div>
      <div className={s.ringButtons}>
        <div className={s.ringBtn}>
          <button className={`${s.round} ${s.decline}`} onClick={onDecline} aria-label="Later">
            <PhoneGlyph down />
          </button>
          <span>Later</span>
        </div>
        <div className={s.ringBtn}>
          <motion.button
            className={`${s.round} ${s.accept}`}
            onClick={onAccept}
            aria-label="Answer"
            animate={{ y: [0, -6, 0, -3, 0] }}
            transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 1.5 }}
          >
            <PhoneGlyph />
          </motion.button>
          <span>Answer</span>
        </div>
      </div>
    </div>
  );
}

function Bubble({ sl, en, showEn, mine, confused, onTap }: { sl: string; en?: string; showEn?: boolean; mine?: boolean; confused?: boolean; onTap?: () => void }) {
  return (
    <motion.button
      layout
      className={`${s.bubble} ${mine ? s.bubbleMine : ''} ${confused ? s.bubbleHuh : ''}`}
      onClick={onTap}
      tabIndex={onTap ? 0 : -1}
      // the "Kaj?" bubble pops in by scale only: fading gold over the teal reads as olive
      initial={confused ? { y: 6, opacity: 1, scale: 0.6 } : { y: 12, opacity: 0, scale: 0.96 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -8, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 480, damping: 30 }}
    >
      {mine && <span className={s.youTag}>You</span>}
      <b className={s.bubbleSl}>{sl}</b>
      {en && (showEn ? <span className={s.bubbleEn}>{en}</span> : <span className={s.bubbleHint}>Tap for English</span>)}
    </motion.button>
  );
}

function EndCard({ replies, retries, time }: { replies: number; retries: number; time: string }) {
  return (
    <motion.div layout className={s.endCard} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 28 }}>
      <span>
        <b>{replies}</b>
        replies
      </span>
      <span>
        <b>{retries}</b>
        {retries === 1 ? '“Kaj?”' : '“Kaj?”s'}
      </span>
      <span>
        <b>{time}</b>
        on the phone
      </span>
    </motion.div>
  );
}

function ReplySheet({ beat, seed, tried, disabled, onPick }: { beat: Reply; seed: number; tried: string[]; disabled: boolean; onPick: (o: string) => void }) {
  const order = useMemo(() => replyOrder(beat, seed), [beat, seed]);
  const [shake, setShake] = useState<string | null>(null);
  return (
    <motion.div className={s.sheet} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '110%' }} transition={{ type: 'spring', stiffness: 420, damping: 38 }} data-testid="call-replies">
      <p className={s.prompt}>{beat.prompt}</p>
      <div className={s.options}>
        {order.map((o) => {
          const off = tried.includes(o);
          return (
            <motion.button
              key={o}
              className={`${s.option} ${off ? s.optionOff : ''}`}
              disabled={disabled || off}
              data-off={off || undefined}
              animate={shake === o ? { x: [0, -7, 7, -4, 4, 0] } : {}}
              transition={{ duration: 0.35 }}
              onClick={() => {
                if (o !== beat.options[0]) setShake(o);
                onPick(o);
              }}
            >
              {o}
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}

/* ───────────── transcript (after the results) ───────────── */

function Transcript({ call, onClose }: { call: Call; onClose: () => void }) {
  const [playingAt, setPlayingAt] = useState<number | null>(null);
  useEffect(() => () => stopSpeech(), []);
  const lines = callLines(call);
  const play = (i: number) => {
    if (!hasAudio()) return;
    setPlayingAt(i);
    const l = lines[i];
    say(l.sl, false, l.who === 'you' ? 'narrator' : l.who, () => setPlayingAt((x) => (x === i ? null : x)));
  };
  return (
    <motion.div className={s.transcript} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 36 }} data-testid="call-transcript">
      <div className={s.tHeader}>
        <button className={s.tClose} onClick={onClose} aria-label="Close transcript">
          <CloseIcon size={26} />
        </button>
        <p className={s.tTitle}>Call transcript</p>
        <span className={s.tClose} aria-hidden />
      </div>
      <div className={s.tLines}>
        <p className={s.tKicker}>Call with {CAST[call.cast].name}</p>
        <h1 className={s.tHeading}>{call.title}</h1>
        {lines.map((l, i) => {
          const you = l.who === 'you';
          return (
            <button key={i} className={`${s.tLine} ${you ? s.tLineYou : ''} ${playingAt === i ? s.tLineOn : ''}`} onClick={() => play(i)}>
              {you ? (
                <span className={s.tYou}>
                  <CheckIcon size={18} color="#fff" />
                </span>
              ) : (
                <HeadAvatar who={call.cast} size={44} speaking={playingAt === i} />
              )}
              <span className={s.tBubble}>
                <span className={s.tWho}>{you ? 'You' : CAST[call.cast].name}</span>
                <b className={s.tSl}>{l.sl}</b>
                <span className={s.tEn}>{l.en}</span>
              </span>
            </button>
          );
        })}
        <div style={{ height: 32 }} />
      </div>
    </motion.div>
  );
}
