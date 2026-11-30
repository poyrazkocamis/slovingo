/**
 * Radio Zlatko: a podcast episode played like a radio show.
 *   cover → warm-up (Zlatko introduces the key words, a second voice reads each twice in mixed order,
 *   then audio match pairs) → playback in the studio with no transcript (back one line, pause, forward up
 *   to the live point) → question beats pause playback → "That's a wrap" → results → transcript.
 * Without any audio (no clips, no device voice) it falls back to captions and a text match.
 */
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { GIST_QUESTION, PODCAST_BY_ID, WARMUP_INTRO, isQuestion, podcastParts, warmupWords, type Podcast, type PodcastBeat, type QuestionBeat } from '../content/podcasts';
import { unitOfLesson } from '../content/units';
import { CAST, MASCOT_NAME, type CastId } from '../characters/names';
import { HeadAvatar } from '../characters/HeadAvatar';
import { Zlatko, type ZlatkoState } from '../characters/Zlatko';
import { GlossText } from '../components/Gloss';
import { Waveform } from '../components/SoundCard';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Button } from '../components/ui/Button';
import { CloseIcon, SpeakerIcon, TurtleIcon } from '../components/icons';
import { MatchEx, Sparkles } from '../lesson/exercises';
import { Results } from '../lesson/Results';
import { hasAudio, say, stopSpeech, type VoiceId } from '../lib/speech';
import { sfx } from '../lib/sound';
import type { Exercise } from '../engine/types';
import { toTextMatch } from '../engine/build';
import { useGame, type LessonSummary } from '../store/game';
import { useSpeakingVoice } from './useSpeakingVoice';
import { PauseGlyph, PlayGlyph, SkipGlyph, TrueMark, FalseMark, HeadphonesGlyph } from './glyphs';
import { RadioStudio, SoundBars, STAGE_W } from './RadioStudio';
import { useShortScreen } from '../lib/useShortScreen';
import { backIndex, canForward, checkChoice, checkPick, checkTf, hear3Chips, hear3Speaker, interactions, radioAccuracy, warmupOrder } from './radio';
import s from './Podcast.module.css';

const HOST_VOICES: VoiceId[] = ['zlatko', 'zlatko_en'];
const CAST_IDS = Object.keys(CAST) as CastId[];
const isCast = (v: VoiceId | null | undefined): v is CastId => !!v && (CAST_IDS as string[]).includes(v);

type Phase = 'cover' | 'warmup' | 'match' | 'play' | 'done';

export function PodcastPlayer({ podcastId, onExit }: { podcastId: string; onExit: () => void }) {
  const pod = PODCAST_BY_ID[podcastId];
  const unit = unitOfLesson(pod.after);
  const color = unit?.color ?? 'soca';
  const completeLesson = useGame((g) => g.completeLesson);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const beats = pod.beats;
  const audioOn = useMemo(() => hasAudio(), []);
  const warm = useMemo(() => warmupWords(pod), [pod]);

  const [phase, setPhase] = useState<Phase>('cover');
  const [idx, setIdx] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(false);
  const [answered, setAnswered] = useState<Set<number>>(new Set());
  const [mistakes, setMistakes] = useState(0);
  const [reaction, setReaction] = useState<ZlatkoState | null>(null);
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  const [transcript, setTranscript] = useState(false);
  const answeredRef = useRef(answered);
  answeredRef.current = answered;
  const run = useRef(0); // bumps on every pause/seek so stale audio callbacks are ignored
  const timers = useRef<number[]>([]);
  const speaking = useSpeakingVoice();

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

  const beat = beats[idx];
  const asking = phase === 'play' && !!beat && isQuestion(beat) && !answered.has(idx);

  /** Speak a list of parts one after another; without audio, wait a reading time instead. */
  const speakParts = (parts: { voice: VoiceId; text: string }[], token: number, slowNow: boolean, done: () => void) => {
    const step = (p: number) => {
      if (run.current !== token) return;
      if (p >= parts.length) return done();
      if (!audioOn) return later(() => step(p + 1), Math.max(1400, parts[p].text.length * 55));
      say(parts[p].text, slowNow, parts[p].voice, () => step(p + 1));
    };
    step(0);
  };

  /* ───── warm-up: intro line, then each word twice in mixed order ───── */
  const [reading, setReading] = useState<number | null>(null); // index into warm
  const order = useMemo(() => warmupOrder(warm.length, pod.episode * 7919), [warm.length, pod.episode]);

  const startWarmup = () => {
    sfx.tap();
    stopAll();
    const token = run.current;
    setPhase('warmup');
    if (!audioOn) return; // the fallback shows the words with their meaning and a Continue button
    speakParts([{ voice: 'zlatko_en', text: WARMUP_INTRO }], token, false, () => {
      const next = (k: number) => {
        if (run.current !== token) return;
        if (k >= order.length) {
          setReading(null);
          later(() => run.current === token && setPhase('match'), 500);
          return;
        }
        setReading(order[k]);
        say(warm[order[k]].sl, false, 'narrator', () => later(() => next(k + 1), 420));
      };
      later(() => next(0), 500);
    });
  };

  const matchEx = useMemo((): Exercise => {
    const ex: Extract<Exercise, { kind: 'matchAudio' }> = { key: `radio-${pod.id}`, kind: 'matchAudio', title: 'Tap the matching pairs', words: [], pairs: warm.map((w) => ({ id: w.id, sl: w.sl, en: w.en })) };
    return audioOn ? ex : toTextMatch(ex);
  }, [pod.id, warm, audioOn]);

  /* ───── playback ───── */
  /** Plays beat i (all its audio parts), then moves on by itself. */
  const playFrom = (i: number, slowNow = slow) => {
    stopAll();
    const token = run.current;
    if (i >= beats.length) {
      setPlaying(false);
      setIdx(beats.length - 1);
      setFurthest(beats.length - 1);
      setPhase('done');
      sfx.complete();
      return;
    }
    setPhase('play');
    setIdx(i);
    setFurthest((f) => Math.max(f, i));
    const b = beats[i];
    if (isQuestion(b)) {
      if (!answeredRef.current.has(i)) {
        setPlaying(false);
        sfx.pop();
        return;
      }
      return playFrom(i + 1, slowNow);
    }
    setPlaying(true);
    speakParts(podcastParts(b), token, slowNow, () => later(() => run.current === token && playFrom(i + 1, slowNow), b.t === 'sl' ? 700 : 380));
  };

  const pause = () => {
    stopAll();
    setPlaying(false);
  };

  const react = (st: ZlatkoState, ms: number) => {
    setReaction(st);
    later(() => setReaction(null), ms);
  };

  const solved = (i: number) => {
    sfx.correct();
    react('happy', 1000);
    setAnswered((prev) => new Set(prev).add(i));
    const token = run.current;
    later(() => run.current === token && playFrom(i + 1), 950);
  };
  const missed = () => {
    sfx.wrong();
    react('sad', 800);
    setMistakes((m) => m + 1);
  };

  const finish = () => {
    sfx.tap();
    stopAll();
    const points = interactions(pod);
    setSummary(completeLesson({ lessonId: pod.id, correct: points, total: points, mistakes, maxCombo: 0, words: pod.words, wordResults: {} }));
  };

  /* ───── the scene ───── */
  const sceneRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(335);
  useLayoutEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const compact = phase === 'warmup' || phase === 'match' || asking;
  // short screens (Safari with its bars) get a smaller studio so the intro and the player fit without scrolling
  const short = useShortScreen();
  const scale = (Math.min(width, 400) / STAGE_W) * (compact ? (phase === 'match' ? 0.5 : 0.62) : short ? 0.8 : 1);

  const hostTalking = speaking === 'zlatko' || speaking === 'zlatko_en';
  const hostState: ZlatkoState = reaction ?? (phase === 'done' ? 'happy' : hostTalking ? 'talking' : 'idle');
  const lineGuest = phase === 'play' && beat?.t === 'sl' && beat.who !== 'zlatko' ? beat.who : null;
  const guest: CastId | null = isCast(speaking) ? speaking : lineGuest;
  const onAir = playing || (speaking !== null && phase !== 'cover');

  const progress = phase === 'cover' ? 0 : phase === 'warmup' ? 0.04 : phase === 'match' ? 0.08 : phase === 'done' ? 1 : 0.1 + (0.9 * idx) / beats.length;

  if (summary)
    return (
      <div className={s.screen}>
        <Results
          summary={summary}
          accuracy={radioAccuracy(interactions(pod), mistakes)}
          maxCombo={0}
          practice={false}
          heading="That's a wrap!"
          message={`You listened to “${pod.title}”. Ears like a chamois.`}
          secondary={{ label: 'View transcript', onClick: () => (sfx.tap(), setTranscript(true)) }}
          onDone={onExit}
        />
        <AnimatePresence>{transcript && <Transcript pod={pod} onClose={() => (stopSpeech(), setTranscript(false))} />}</AnimatePresence>
      </div>
    );

  const guestIds = [...new Set(beats.flatMap((b) => (b.t === 'sl' && b.who !== 'zlatko' ? [b.who] : [])))];
  const guestNames = guestIds.map((w) => CAST[w].name);

  return (
    <div className={s.screen} data-phase={phase}>
      <div className={s.header}>
        <button
          className={s.close}
          onClick={() => {
            pause();
            onExit();
          }}
          aria-label="Close episode"
        >
          <CloseIcon size={26} />
        </button>
        <div className={s.headBar}>
          <ProgressBar value={progress} height={14} color={color === 'gold' ? 'gold' : 'alpine'} />
        </div>
        <span className={s.close} aria-hidden />
      </div>

      <div className={s.sceneWrap} ref={sceneRef}>
        <motion.div layout transition={{ type: 'spring', stiffness: 300, damping: 32 }}>
          <RadioStudio onAir={onAir} host={hostState} hostVoices={HOST_VOICES} cosmetic={cosmetic} guest={guest} guestSpeaking={isCast(speaking)} scale={scale} />
        </motion.div>
      </div>

      <div className={s.body}>
        <AnimatePresence mode="wait" initial={false}>
          {phase === 'cover' && (
            <motion.div key="cover" className={s.panel} {...fade}>
              <p className={s.kicker}>Radio Zlatko · Episode {pod.episode}</p>
              <h1 className={s.title}>{pod.title}</h1>
              <p className={s.sub}>
                With {MASCOT_NAME} and {guestNames.join(' and ') || CAST[pod.guest].name}
              </p>
              <p className={s.blurb}>{pod.blurb}</p>
              <p className={s.howto}>
                <HeadphonesGlyph size={22} color="var(--soca-deep)" />
                <span>No transcript while it plays: just listen. It pauses for a few questions.</span>
              </p>
            </motion.div>
          )}

          {phase === 'warmup' && (
            <motion.div key="warm" className={s.panel} {...fade}>
              <p className={s.kicker}>Warm-up</p>
              <h2 className={s.qTitle}>{audioOn ? 'Words for today’s show' : 'Words for today’s show'}</h2>
              {audioOn ? (
                <>
                  <div className={s.tokens}>
                    {warm.map((w, i) => (
                      <motion.span key={w.id} className={`${s.token} ${reading === i ? s.tokenOn : ''}`} animate={reading === i ? { y: [0, -6, 0] } : { y: 0 }} transition={{ duration: 0.35 }}>
                        <Waveform text={w.sl} playing={reading === i} />
                      </motion.span>
                    ))}
                  </div>
                  <p className={s.note}>Listen: you will hear each word twice.</p>
                </>
              ) : (
                <>
                  <ul className={s.wordList}>
                    {warm.map((w) => (
                      <li key={w.id}>
                        <b>{w.sl}</b>
                        <span>{w.en}</span>
                      </li>
                    ))}
                  </ul>
                  <Button block onClick={() => (sfx.tap(), setPhase('match'))}>
                    Continue
                  </Button>
                </>
              )}
            </motion.div>
          )}

          {phase === 'match' && (
            <motion.div key="match" className={`${s.panel} ${s.matchPanel}`} {...fade}>
              <MatchEx ex={matchEx as Extract<Exercise, { kind: 'match' | 'matchAudio' }>} onMistake={missed} onDone={() => later(() => playFrom(0), 400)} />
            </motion.div>
          )}

          {phase === 'play' && asking && beat && isQuestion(beat) && (
            <motion.div key={`q${idx}`} className={s.panel} {...rise}>
              <QuestionPanel pod={pod} beat={beat} audioOn={audioOn} onRight={() => solved(idx)} onWrong={missed} />
            </motion.div>
          )}

          {phase === 'play' && !asking && (
            <motion.div key="play" className={`${s.panel} ${s.center}`} {...fade}>
              <p className={s.kicker}>Radio Zlatko · Episode {pod.episode}</p>
              <h1 className={s.titleSmall}>{pod.title}</h1>
              {audioOn ? (
                <>
                  <OnAirLabel speaking={speaking} playing={playing} />
                  <LineUp guests={guestIds.length ? guestIds : [pod.guest]} speaking={speaking} />
                </>
              ) : (
                beat && <Caption beat={beat} />
              )}
            </motion.div>
          )}

          {phase === 'done' && (
            <motion.div key="done" className={`${s.panel} ${s.center}`} {...rise}>
              <p className={s.kicker}>Radio Zlatko · Episode {pod.episode}</p>
              <h1 className={s.title}>That’s a wrap!</h1>
              <p className={s.sub}>The transcript is waiting for you after the results.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className={s.controls}>
        {phase === 'cover' && (
          <Button block onClick={startWarmup} silent>
            Start the show
          </Button>
        )}
        {phase === 'done' && (
          <Button block variant="success" onClick={finish} silent>
            Finish episode
          </Button>
        )}
        {phase === 'play' && !asking && (
          <div className={s.buttons}>
            <button
              className={`${s.small} ${slow ? s.smallOn : ''}`}
              aria-label="Slow Slovenian"
              aria-pressed={slow}
              onClick={() => {
                sfx.tap();
                setSlow(!slow);
                if (playing) playFrom(idx, !slow);
              }}
            >
              <TurtleIcon size={24} color={slow ? '#fff' : 'var(--ink-soft)'} />
            </button>
            <button className={`${s.round} ${s.roundSea}`} aria-label="Previous line" disabled={idx === 0} onClick={() => (sfx.tap(), playFrom(backIndex(idx)))}>
              <SkipGlyph back color="#fff" />
            </button>
            <motion.button className={s.play} whileTap={{ scale: 0.92 }} aria-label={playing ? 'Pause' : 'Play'} onClick={() => (playing ? pause() : playFrom(idx))}>
              {playing ? <PauseGlyph /> : <PlayGlyph />}
            </motion.button>
            <button className={`${s.round} ${s.roundSea}`} aria-label="Next line" disabled={!canForward(idx, furthest)} onClick={() => (sfx.tap(), playFrom(idx + 1))}>
              <SkipGlyph color="#fff" />
            </button>
            <span className={s.small} aria-hidden />
          </div>
        )}
      </div>
    </div>
  );
}

const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2 } };
const rise = { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 12 }, transition: { type: 'spring' as const, stiffness: 420, damping: 32 } };

function OnAirLabel({ speaking, playing }: { speaking: VoiceId | null; playing: boolean }) {
  const name = speaking === 'zlatko' || speaking === 'zlatko_en' ? MASCOT_NAME : isCast(speaking) ? CAST[speaking].name : null;
  return (
    <div className={s.onAir} aria-live="polite">
      {playing ? (
        <>
          <SoundBars on={!!speaking} plain />
          <span>{name ? `${name} is talking` : 'On air'}</span>
        </>
      ) : (
        <span className={s.paused}>Paused</span>
      )}
    </div>
  );
}

/** Who is on today's show: one seat per voice, the one talking lifts and turns Soča. */
function LineUp({ guests, speaking }: { guests: CastId[]; speaking: VoiceId | null }) {
  const hostOn = speaking === 'zlatko' || speaking === 'zlatko_en';
  return (
    <div className={s.lineup}>
      <span className={`${s.seat} ${hostOn ? s.seatOn : ''}`} data-seat="zlatko">
        <ZlatkoFace size={52} />
        <span className={s.seatName}>{MASCOT_NAME}</span>
      </span>
      {guests.map((g) => (
        <span key={g} className={`${s.seat} ${speaking === g ? s.seatOn : ''}`} data-seat={g}>
          <HeadAvatar who={g} size={52} speaking={speaking === g} />
          <span className={s.seatName}>{CAST[g].name}</span>
        </span>
      ))}
    </div>
  );
}

/** No-audio fallback: the current line as a caption. */
function Caption({ beat }: { beat: PodcastBeat }) {
  if (beat.t === 'host')
    return (
      <p className={s.caption}>
        <b>{MASCOT_NAME}</b> <GlossText text={beat.text} />
      </p>
    );
  if (beat.t === 'sl')
    return (
      <p className={s.caption}>
        <b>{beat.who === 'zlatko' ? MASCOT_NAME : CAST[beat.who].name}</b> <span className={s.slLine}>{beat.sl}</span>
        <span className={s.enLine}>{beat.en}</span>
      </p>
    );
  return null;
}

/* ───────────── questions ───────────── */

function QuestionPanel({ pod, beat, audioOn, onRight, onWrong }: { pod: Podcast; beat: QuestionBeat; audioOn: boolean; onRight: () => void; onWrong: () => void }) {
  if (beat.t === 'hear3') return <Hear3 pod={pod} beat={beat} audioOn={audioOn} onRight={onRight} onWrong={onWrong} />;
  if (beat.t === 'tf') return <TrueFalse beat={beat} onRight={onRight} onWrong={onWrong} />;
  return <Choice beat={beat} audioOn={audioOn} onRight={onRight} onWrong={onWrong} />;
}

function Hear3({ pod, beat, audioOn, onRight, onWrong }: { pod: Podcast; beat: Extract<QuestionBeat, { t: 'hear3' }>; audioOn: boolean; onRight: () => void; onWrong: () => void }) {
  const chips = useMemo(() => hear3Chips(beat), [beat]);
  const voice = hear3Speaker(pod, beat) ?? 'narrator';
  const [picked, setPicked] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [shake, setShake] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);
  const done = picked.length >= beat.picks.length;
  const replay = useCallback(() => {
    if (!audioOn) return;
    setReplaying(true);
    say(beat.line, false, voice, () => setReplaying(false));
  }, [audioOn, beat.line, voice]);
  useEffect(() => {
    const t = setTimeout(replay, 350);
    return () => clearTimeout(t);
  }, [replay]);

  return (
    <div data-q="hear3">
      <p className={s.kicker}>Question</p>
      <h2 className={s.qTitle}>{audioOn ? 'Select 3 words you hear' : 'Select the 3 words in this line'}</h2>
      {audioOn ? (
        <button className={s.replay} onClick={() => (sfx.tap(), replay())} aria-label="Play the line again">
          <span className={`${s.replayBadge} ${replaying ? s.replayOn : ''}`}>
            <SpeakerIcon size={24} color="#fff" />
          </span>
          <Waveform text={beat.line} playing={replaying} />
        </button>
      ) : (
        <p className={s.caption}>
          <span className={s.slLine}>{beat.line}</span>
        </p>
      )}
      <div className={s.chips}>
        {chips.map((c) => {
          const isPicked = picked.includes(c);
          const isWrong = wrong.includes(c);
          return (
            <motion.button
              key={c}
              data-chip={c}
              className={`${s.chip} ${isPicked ? s.chipRight : ''} ${isWrong ? s.chipWrong : ''}`}
              disabled={isPicked || isWrong || done}
              animate={shake === c ? { x: [0, -7, 7, -4, 4, 0] } : isPicked ? { scale: [1, 1.1, 1] } : {}}
              transition={{ duration: 0.35 }}
              onClick={() => {
                if (checkPick(beat, c)) {
                  const next = [...picked, c];
                  setPicked(next);
                  if (next.length >= beat.picks.length) onRight();
                  else sfx.select();
                } else {
                  setWrong((w) => [...w, c]);
                  setShake(c);
                  onWrong();
                }
              }}
            >
              {c}
            </motion.button>
          );
        })}
      </div>
      <p className={s.note}>
        {picked.length} of {beat.picks.length} found
      </p>
    </div>
  );
}

function TrueFalse({ beat, onRight, onWrong }: { beat: Extract<QuestionBeat, { t: 'tf' }>; onRight: () => void; onWrong: () => void }) {
  const [wrong, setWrong] = useState<boolean | null>(null);
  const [right, setRight] = useState(false);
  const [shake, setShake] = useState<boolean | null>(null);
  const card = (val: boolean) => {
    const isRight = right && val === beat.answer;
    const isWrong = wrong === val;
    return (
      <motion.button
        key={String(val)}
        className={`${s.tfCard} ${isRight ? s.tfRight : ''} ${isWrong ? s.tfWrong : ''}`}
        disabled={right || isWrong}
        aria-label={val ? 'True' : 'False'}
        animate={shake === val ? { x: [0, -7, 7, -4, 4, 0] } : isRight ? { scale: [1, 1.06, 1] } : {}}
        transition={{ duration: 0.35 }}
        onClick={() => {
          if (checkTf(beat, val)) {
            setRight(true);
            onRight();
          } else {
            setWrong(val);
            setShake(val);
            onWrong();
          }
        }}
      >
        {val ? <TrueMark size={50} /> : <FalseMark size={50} />}
        <span>{val ? 'True' : 'False'}</span>
        {isRight && <Sparkles />}
      </motion.button>
    );
  };
  return (
    <div data-q="tf">
      <p className={s.kicker}>True or false?</p>
      <p className={s.statement}>{beat.statement}</p>
      <div className={s.tfRow}>
        {card(true)}
        {card(false)}
      </div>
    </div>
  );
}

function Choice({ beat, audioOn, onRight, onWrong }: { beat: Extract<QuestionBeat, { t: 'q' | 'gist' }>; audioOn: boolean; onRight: () => void; onWrong: () => void }) {
  const order = useMemo(() => [...beat.options].sort(() => Math.random() - 0.5), [beat.options]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [right, setRight] = useState(false);
  const [shake, setShake] = useState<string | null>(null);
  const gist = beat.t === 'gist';
  useEffect(() => {
    if (!gist || !audioOn) return;
    const t = setTimeout(() => say(GIST_QUESTION.sl, false, 'zlatko'), 350);
    return () => clearTimeout(t);
  }, [gist, audioOn]);
  return (
    <div data-q={beat.t}>
      <p className={s.kicker}>{gist ? 'Last question' : 'Quick question'}</p>
      {gist ? (
        <button className={s.gistQ} onClick={() => audioOn && say(GIST_QUESTION.sl, false, 'zlatko')} aria-label={`${GIST_QUESTION.sl} (${GIST_QUESTION.en})`}>
          {audioOn && (
            <span className={s.gistSpeaker}>
              <SpeakerIcon size={20} color="var(--sea)" />
            </span>
          )}
          <span>
            <span className={s.qTitle}>{GIST_QUESTION.sl}</span>
            <span className={s.gloss}>{GIST_QUESTION.en}</span>
          </span>
        </button>
      ) : (
        <h2 className={s.qTitle}>{beat.q}</h2>
      )}
      <div className={s.options}>
        {order.map((o) => {
          const bad = wrong.includes(o);
          const good = right && o === beat.options[0];
          return (
            <motion.button
              key={o}
              className={`${s.option} ${good ? s.optionRight : ''} ${bad ? s.optionWrong : ''}`}
              disabled={bad || right}
              animate={shake === o ? { x: [0, -8, 8, -5, 5, 0] } : {}}
              transition={{ duration: 0.35 }}
              onClick={() => {
                if (checkChoice(beat, o)) {
                  setRight(true);
                  onRight();
                } else {
                  setWrong((w) => [...w, o]);
                  setShake(o);
                  onWrong();
                }
              }}
            >
              {o}
              {good && <Sparkles />}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────── transcript (after the results) ───────────── */

function ZlatkoFace({ size = 44 }: { size?: number }) {
  return (
    <span className={s.zFace} style={{ width: size, height: size }}>
      <span style={{ position: 'absolute', left: -size * 0.38, top: -size * 0.12 }}>
        <Zlatko state="idle" size={size * 1.76} />
      </span>
    </span>
  );
}

function Transcript({ pod, onClose }: { pod: Podcast; onClose: () => void }) {
  const [playingAt, setPlayingAt] = useState<number | null>(null);
  useEffect(() => () => stopSpeech(), []);
  const play = (i: number, b: PodcastBeat) => {
    const parts = podcastParts(b);
    if (!parts.length || !hasAudio()) return;
    setPlayingAt(i);
    const step = (p: number) => {
      if (p >= parts.length) return setPlayingAt((x) => (x === i ? null : x));
      say(parts[p].text, false, parts[p].voice, () => step(p + 1));
    };
    step(0);
  };
  return (
    <motion.div className={s.transcript} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 36 }}>
      <div className={s.header}>
        <button className={s.close} onClick={onClose} aria-label="Close transcript">
          <CloseIcon size={26} />
        </button>
        <p className={s.headTitle}>Review the episode</p>
        <span className={s.close} aria-hidden />
      </div>
      <div className={s.lines}>
        <p className={s.kicker}>Radio Zlatko · Episode {pod.episode}</p>
        <h1 className={s.titleSmall}>{pod.title}</h1>
        {pod.beats.map((b, i) => {
          if (isQuestion(b)) return null;
          const who: CastId | 'zlatko' = b.t === 'host' ? 'zlatko' : b.who;
          const mine = who === 'zlatko';
          return (
            <button key={i} className={`${s.line} ${mine ? '' : s.lineGuest} ${playingAt === i ? s.lineOn : ''}`} onClick={() => play(i, b)}>
              {mine ? <ZlatkoFace /> : <HeadAvatar who={who} size={44} speaking={playingAt === i} />}
              <span className={s.lineBubble}>
                <span className={s.who}>{mine ? MASCOT_NAME : CAST[who].name}</span>
                {b.t === 'host' ? (
                  <span className={s.text}>
                    <GlossText text={b.text} />
                  </span>
                ) : (
                  <span className={s.text}>
                    <b className={s.slLine}>{b.sl}</b>
                    <span className={s.enLine}>{b.en}</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
        <div style={{ height: 32 }} />
      </div>
    </motion.div>
  );
}
