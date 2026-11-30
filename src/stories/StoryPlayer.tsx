import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { STORY_BY_ID, type Mood as LineMood, type Speaker, type StoryBeat } from '../content/stories';
import type { CastId } from '../characters/names';
import { checkChunk, checkHear, checkTf, hearTiles, hearWords, missingOptions, missingParts } from './ladder';
import { FalseMark, TrueMark } from './glyphs';
import { VOCAB_BY_ID } from '../content/vocab';
import { unitOfLesson } from '../content/units';
import { CAST } from '../characters/names';
import { CastMember } from '../characters/Cast';
import { HeadAvatar } from '../characters/HeadAvatar';
import { Scene } from '../components/Scenes';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Button } from '../components/ui/Button';
import { CheckIcon, CloseIcon, SpeakerIcon } from '../components/icons';
import { HintText, MatchEx, Sparkles } from '../lesson/exercises';
import { Results } from '../lesson/Results';
import { canSay, hasAudio, listenOk, pauseListening, say, stopSpeech } from '../lib/speech';
import { sfx } from '../lib/sound';
import { useGame, type LessonSummary } from '../store/game';
import { useSpeakingVoice } from './useSpeakingVoice';
import { useKaraoke } from './useKaraoke';
import s from './Story.module.css';

const voiceOf = (who: Speaker) => (who === 'you' || who === 'narrator' ? 'narrator' : who);
const isChallenge = (b: StoryBeat) => b.t !== 'line';
type Beat<K extends StoryBeat['t']> = Extract<StoryBeat, { t: K }>;

/** Random order, fixed for the session. */
function useShuffled<T>(items: T[]) {
  return useMemo(() => [...items].sort(() => Math.random() - 0.5), [items]);
}

export function StoryPlayer({ storyId, onExit }: { storyId: string; onExit: () => void }) {
  const story = STORY_BY_ID[storyId];
  const region = unitOfLesson(story.after)?.region ?? 'maribor';
  const completeLesson = useGame((g) => g.completeLesson);
  const [shown, setShown] = useState(0); // beats revealed
  const [solved, setSolved] = useState<Set<number>>(new Set());
  const [mistakes, setMistakes] = useState(0);
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  // A beat that needs a Check (the build-the-sentence beat) hands it to the footer, so there is one action on screen
  const [footerCheck, setFooterCheck] = useState<FooterCheck | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const speaking = useSpeakingVoice();

  const beats = story.beats;
  const current = shown > 0 ? beats[shown - 1] : null;
  const waiting = !!current && isChallenge(current) && !solved.has(shown - 1);
  const challenges = beats.filter(isChallenge).length;

  // Speak each line as it appears
  const reveal = (n: number) => {
    setShown(n);
    const b = beats[n - 1];
    if (b?.t === 'line' && hasAudio()) setTimeout(() => say(b.sl, false, voiceOf(b.who)), 250);
    else if (b) sfx.pop();
  };
  useEffect(() => {
    const t = setTimeout(() => reveal(1), 500);
    return () => {
      clearTimeout(t);
      stopSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the newest beat in view
  useEffect(() => {
    const el = scrollRef.current;
    if (el) setTimeout(() => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }), 60);
  }, [shown, solved]);

  const onSolve = (i: number, spoken?: string, voice: Speaker = 'you') => {
    sfx.correct();
    setSolved((prev) => new Set(prev).add(i));
    if (spoken && hasAudio()) setTimeout(() => say(spoken, false, voiceOf(voice)), 350);
  };
  const onMiss = () => {
    sfx.wrong();
    setMistakes((m) => m + 1);
  };

  const next = () => {
    sfx.tap();
    stopSpeech();
    if (shown < beats.length) return reveal(shown + 1);
    const sum = completeLesson({ lessonId: story.id, correct: challenges, total: challenges, mistakes, maxCombo: 0, words: story.words, wordResults: {} });
    setSummary(sum);
  };

  if (summary)
    return (
      <div className={s.screen}>
        <Results
          summary={summary}
          accuracy={challenges / Math.max(1, challenges + mistakes)}
          maxCombo={0}
          practice={false}
          heading="Story complete!"
          message={`You finished “${story.title}”. Its words are now in your review deck.`}
          onDone={onExit}
        />
      </div>
    );

  const last = shown >= beats.length && !waiting;
  // The "why" behind the answer you just found shows in the footer, like lesson feedback, and leaves with Continue
  const explain = current && solved.has(shown - 1) ? explanation(current) : null;

  return (
    <div className={s.screen}>
      <div className={s.header}>
        <button
          className={s.close}
          onClick={() => {
            stopSpeech();
            onExit();
          }}
          aria-label="Close story"
        >
          <CloseIcon size={26} />
        </button>
        <div className={s.bar}>
          <ProgressBar value={(shown - (waiting ? 1 : 0)) / beats.length} height={18} />
        </div>
      </div>

      <div className={s.scroll} ref={scrollRef}>
        <div className={s.cover}>
          <div className={s.coverArt}>
            <Scene region={region} />
          </div>
          <div className={s.coverCast}>
            <CastMember who={story.cast} size={96} state={shown === 0 ? 'idle' : 'happy'} />
          </div>
          <p className={s.kicker}>Story</p>
          <h1 className={s.title}>{story.title}</h1>
        </div>

        <div className={s.flow}>
          {beats.slice(0, shown).map((b, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
              <BeatView beat={b} cast={story.cast} active={i === shown - 1} solved={solved.has(i)} speaking={speaking} onSolve={(spoken, who) => onSolve(i, spoken, who)} onMiss={onMiss} setCheck={setFooterCheck} />
            </motion.div>
          ))}
        </div>
      </div>

      <div className={`${s.footer} ${explain ? s.footerRight : ''}`}>
        <AnimatePresence initial={false}>
          {explain && (
            <motion.div
              key={shown}
              className={s.explain}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            >
              <span className={s.explainBadge}>
                <CheckIcon size={22} color="var(--alpine)" />
              </span>
              <p className={s.explainText}>{explain}</p>
            </motion.div>
          )}
        </AnimatePresence>
        {waiting && footerCheck ? (
          <Button block variant="primary" disabled={!footerCheck.ready} onClick={footerCheck.run} silent>
            Check
          </Button>
        ) : (
        <Button block variant={last ? 'success' : 'primary'} disabled={waiting || shown === 0} onClick={next} silent>
          {last ? 'Finish story' : 'Continue'}
        </Button>
        )}
      </div>
    </div>
  );
}

/** The short explanation shown in the footer once a challenge beat is solved. */
function explanation(beat: StoryBeat): React.ReactNode | null {
  switch (beat.t) {
    case 'gap':
    case 'missing':
    case 'ask':
    case 'tf':
      return beat.why ?? null;
    case 'why':
      return beat.because ?? null;
    case 'chunk':
      return (
        <>
          <b>{beat.answer.replace(/[.,!?]+$/, '')}</b> means “{beat.meaning}”.
        </>
      );
    default:
      return null;
  }
}

/* ───────────── beats ───────────── */

interface FooterCheck {
  ready: boolean;
  run: () => void;
}

interface BeatProps {
  beat: StoryBeat;
  cast: CastId;
  active: boolean;
  solved: boolean;
  speaking: string | null;
  onSolve: (spoken?: string, who?: Speaker) => void;
  setCheck: (c: FooterCheck | null) => void;
  onMiss: () => void;
}

function BeatView({ beat, cast, active, solved, speaking, onSolve, onMiss, setCheck }: BeatProps) {
  switch (beat.t) {
    case 'line':
      return <Line who={beat.who} sl={beat.sl} en={beat.en} mood={beat.mood} speaking={speaking} />;
    case 'say':
      return solved ? <Line who="you" sl={beat.options[0]} en={beat.en} speaking={speaking} revealEn /> : <SayBeat beat={beat} active={active} onSolve={onSolve} onMiss={onMiss} />;
    case 'gap':
      return solved ? <Line who={beat.who} sl={beat.sl} en={beat.en} mood={beat.mood} speaking={speaking} revealEn /> : <GapBeat beat={beat} onSolve={onSolve} onMiss={onMiss} speaking={speaking} />;
    case 'ask':
      return <AskBeat beat={beat} solved={solved} onSolve={onSolve} onMiss={onMiss} />;
    case 'pairs':
      return <PairsBeat words={beat.words} solved={solved} onSolve={onSolve} />;
    case 'tf':
      return <TfBeat beat={beat} cast={cast} solved={solved} onSolve={onSolve} onMiss={onMiss} />;
    case 'why':
      return <WhyBeat beat={beat} cast={cast} solved={solved} onSolve={onSolve} onMiss={onMiss} />;
    case 'chunk':
      return <ChunkBeat beat={beat} cast={cast} solved={solved} speaking={speaking} onSolve={onSolve} onMiss={onMiss} />;
    case 'missing':
      return solved ? <Line who={beat.who} sl={beat.sl} en={beat.en} mood={beat.mood} speaking={speaking} revealEn cheer /> : <MissingBeat beat={beat} cast={cast} speaking={speaking} onSolve={onSolve} onMiss={onMiss} />;
    case 'hear':
      return solved ? <Line who={beat.who} sl={beat.sl} en={beat.en} mood={beat.mood} speaking={speaking} revealEn cheer /> : <HearBeat beat={beat} cast={cast} active={active} speaking={speaking} onSolve={onSolve} onMiss={onMiss} setCheck={setCheck} />;
  }
}

function Line({ who, sl, en, mood = 'neutral', note, revealEn, cheer }: { who: Speaker; sl: string; en: string; mood?: LineMood; speaking: string | null; note?: string; revealEn?: boolean; cheer?: boolean }) {
  // a line you just rebuilt: its speaker keeps the happy hop for a moment
  const [happy, setHappy] = useState(!!cheer);
  useEffect(() => {
    if (!happy) return;
    const t = setTimeout(() => setHappy(false), 1600);
    return () => clearTimeout(t);
  }, [happy]);
  // After you answer, the meaning of what you just said stays visible (tap any other line to see its English).
  const [showEn, setShowEn] = useState(!!revealEn);
  const voice = voiceOf(who);
  // karaoke: while this exact line plays, the spoken word lights up
  const word = useKaraoke(sl, voice);
  const talking = word !== null && who !== 'you' && who !== 'narrator';
  const replay = (
    <button
      className={s.replay}
      aria-label="Play again"
      onClick={(e) => {
        e.stopPropagation();
        say(sl, false, voice);
      }}
    >
      <SpeakerIcon size={18} color="var(--sea)" />
    </button>
  );
  const text = (
    <div className={s.lineText} onClick={() => setShowEn(!showEn)}>
      <span className={s.sl}>
        <HintText text={sl} karaoke={word} />
      </span>
      <AnimatePresence>
        {showEn && (
          <motion.span className={s.en} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            {en}
          </motion.span>
        )}
      </AnimatePresence>
      {note && <span className={s.note}>{note}</span>}
    </div>
  );
  if (who === 'narrator')
    return (
      <div className={s.narrator}>
        {hasAudio() && replay}
        {text}
      </div>
    );
  if (who === 'you')
    return (
      <div className={s.youRow}>
        <div className={`${s.bubble} ${s.youBubble}`}>{text}</div>
      </div>
    );
  return (
    <div className={s.castRow}>
      <div className={s.avatar}>
        <HeadAvatar who={who} mood={happy ? 'happy' : mood} speaking={talking} />
      </div>
      <div className={s.bubbleCol}>
        <span className={s.name}>{CAST[who].name}</span>
        <div className={s.bubble} data-mood={mood}>
          {hasAudio() && replay}
          {text}
        </div>
      </div>
    </div>
  );
}

function Choices({ options, right, onSolve, onMiss, solved, speakOptions, onRight }: { options: string[]; right: string; solved: boolean; speakOptions?: boolean; onSolve: () => void; onMiss: () => void; onRight?: () => void }) {
  const order = useShuffled(options);
  const [wrong, setWrong] = useState<string[]>([]);
  const [shake, setShake] = useState<string | null>(null);
  return (
    <div className={s.choices}>
      {order.map((o) => {
        const isRight = solved && o === right;
        const isWrong = wrong.includes(o);
        if (solved && !isRight) return null;
        return (
          <motion.button
            key={o}
            className={`${s.choice} ${isRight ? s.choiceRight : ''} ${isWrong ? s.choiceWrong : ''}`}
            disabled={solved || isWrong}
            animate={shake === o ? { x: [0, -8, 8, -5, 5, 0] } : {}}
            transition={{ duration: 0.35 }}
            onClick={() => {
              if (speakOptions && hasAudio()) say(o);
              if (o === right) {
                onRight?.();
                onSolve();
              } else {
                setWrong((w) => [...w, o]);
                setShake(o);
                onMiss();
              }
            }}
          >
            {o}
            {isRight && <Sparkles />}
          </motion.button>
        );
      })}
    </div>
  );
}

function SayBeat({ beat, active, onSolve, onMiss }: { beat: Extract<StoryBeat, { t: 'say' }>; active: boolean; onSolve: BeatProps['onSolve']; onMiss: () => void }) {
  return (
    <div className={`${s.challenge} ${active ? '' : s.dim}`}>
      <p className={s.challengeKicker}>What does Alex say?</p>
      <p className={s.challengeQ}>{beat.prompt}</p>
      <Choices options={beat.options} right={beat.options[0]} solved={false} onSolve={() => onSolve(beat.options[0], 'you')} onMiss={onMiss} />
    </div>
  );
}

function GapBeat({ beat, onSolve, onMiss, speaking }: { beat: Extract<StoryBeat, { t: 'gap' }>; onSolve: BeatProps['onSolve']; onMiss: () => void; speaking: string | null }) {
  const at = beat.sl.indexOf(beat.gap);
  const before = beat.sl.slice(0, at);
  const after = beat.sl.slice(at + beat.gap.length);
  const order = useShuffled([beat.gap, ...beat.wrong]);
  const [wrong, setWrong] = useState<string[]>([]);
  const who = beat.who;
  const talking = speaking === voiceOf(who);
  const line = (
    <span className={s.sl}>
      {before}
      <span className={s.blank} aria-label="missing word" />
      {after}
    </span>
  );
  return (
    <div className={s.challenge}>
      <p className={s.challengeKicker}>Complete the line</p>
      {who === 'you' || who === 'narrator' ? (
        <div className={who === 'you' ? s.youRow : s.narrator}>
          <div className={who === 'you' ? `${s.bubble} ${s.youBubble}` : s.lineText}>{line}</div>
        </div>
      ) : (
        <div className={s.castRow}>
          <div className={s.avatar}>
            <HeadAvatar who={who} mood={beat.mood} speaking={talking} />
          </div>
          <div className={s.bubbleCol}>
            <span className={s.name}>{CAST[who].name}</span>
            <div className={s.bubble}>{line}</div>
          </div>
        </div>
      )}
      <div className={s.wordBank}>
        {order.map((w) => (
          <motion.button
            key={w}
            className={`${s.word} ${wrong.includes(w) ? s.choiceWrong : ''}`}
            disabled={wrong.includes(w)}
            whileTap={{ scale: 0.94 }}
            onClick={() => {
              if (w === beat.gap) onSolve(beat.sl, who);
              else {
                setWrong((x) => [...x, w]);
                onMiss();
              }
            }}
          >
            {w}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function AskBeat({ beat, solved, onSolve, onMiss }: { beat: Extract<StoryBeat, { t: 'ask' }>; solved: boolean; onSolve: BeatProps['onSolve']; onMiss: () => void }) {
  return (
    <div className={s.challenge}>
      <p className={s.challengeKicker}>Quick question</p>
      <p className={s.challengeQ}>{beat.q}</p>
      <Choices options={beat.options} right={beat.options[0]} solved={solved} onSolve={() => onSolve()} onMiss={onMiss} />
    </div>
  );
}

function PairsBeat({ words, solved, onSolve }: { words: string[]; solved: boolean; onSolve: BeatProps['onSolve'] }) {
  const ex = useMemo(
    () => ({
      key: 'story-pairs',
      kind: 'match' as const,
      title: 'Tap the pairs',
      words,
      pairs: words.map((id) => ({ id, sl: VOCAB_BY_ID[id].sl, en: VOCAB_BY_ID[id].en })),
    }),
    [words],
  );
  if (solved)
    return (
      <div className={`${s.challenge} ${s.pairsDone}`}>
        <p className={s.challengeKicker}>Words from this story</p>
        <div className={s.wordBank}>
          {ex.pairs.map((p) => (
            <span key={p.id} className={s.learned}>
              <b>{p.sl}</b> {p.en}
            </span>
          ))}
        </div>
      </div>
    );
  return (
    <div className={s.challenge}>
      <MatchEx ex={ex} onDone={() => onSolve()} onMistake={() => {}} />
    </div>
  );
}

/* ───────────── the question ladder ───────────── */

type Mood = 'idle' | 'happy' | 'sad';

/** The cast reacts to an answer: a happy hop when right, a slump for a moment when wrong. */
function useMood() {
  const [mood, setMood] = useState<Mood>('idle');
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  return {
    mood,
    right: () => {
      clearTimeout(t.current);
      setMood('happy');
    },
    wrong: () => {
      clearTimeout(t.current);
      setMood('sad');
      t.current = setTimeout(() => setMood('idle'), 1300);
    },
  };
}

const isCast = (who: Speaker): who is CastId => who !== 'you' && who !== 'narrator';

/** A reacting head: the answer's reaction (happy / sad) wins over the line's own mood. */
function Head({ who, mood, base = 'neutral', talking }: { who: CastId; mood: Mood; base?: LineMood; talking?: boolean }) {
  return (
    <div className={s.avatar}>
      <HeadAvatar who={who} mood={mood !== 'idle' ? mood : base} speaking={!!talking && mood === 'idle'} />
    </div>
  );
}

/** A question card's top: the reacting head (speaker, else the story's cast) beside the kicker and question. */
function QHead({ who, mood, kicker, q }: { who: CastId; mood: Mood; kicker: string; q?: React.ReactNode }) {
  return (
    <div className={s.qHead}>
      <Head who={who} mood={mood} />
      <div className={s.qText}>
        <p className={s.challengeKicker}>{kicker}</p>
        {q && <p className={s.challengeQ}>{q}</p>}
      </div>
    </div>
  );
}

/** Wraps a bubble the way a line of `who` is shown (cast row with a head, Alex on the right, narrator plain). */
function Speech({ who, mood, base, speaking, children, tone }: { who: Speaker; mood: Mood; base?: LineMood; speaking: string | null; children: React.ReactNode; tone?: 'right' | 'bad' }) {
  const toneCls = tone === 'right' ? s.bubbleRight : tone === 'bad' ? s.bubbleBad : '';
  if (isCast(who))
    return (
      <div className={s.castRow}>
        <Head who={who} mood={mood} base={base} talking={speaking === voiceOf(who)} />
        <div className={s.bubbleCol}>
          <span className={s.name}>{CAST[who].name}</span>
          <div className={`${s.bubble} ${toneCls}`}>{children}</div>
        </div>
      </div>
    );
  return (
    <div className={who === 'you' ? s.youRow : ''}>
      <div className={`${s.bubble} ${who === 'you' ? s.youBubble : s.narrBubble} ${toneCls}`}>{children}</div>
    </div>
  );
}

function TfBeat({ beat, cast, solved, onSolve, onMiss }: { beat: Beat<'tf'>; cast: CastId; solved: boolean; onSolve: BeatProps['onSolve']; onMiss: () => void }) {
  const m = useMood();
  const [wrong, setWrong] = useState<boolean | null>(null);
  const card = (v: boolean) => {
    const right = solved && v === beat.answer;
    const bad = wrong === v;
    return (
      <motion.button
        key={String(v)}
        className={`${s.tfCard} ${right ? s.tfRight : ''} ${bad ? s.tfBad : ''} ${solved && !right ? s.tfFaded : ''}`}
        disabled={solved || bad}
        aria-label={v ? 'True' : 'False'}
        whileTap={{ scale: 0.95 }}
        animate={bad ? { x: [0, -8, 8, -5, 5, 0] } : right ? { scale: [1, 1.06, 1] } : {}}
        transition={{ duration: 0.35 }}
        onClick={() => {
          if (checkTf(beat, v)) {
            m.right();
            onSolve();
          } else {
            setWrong(v);
            m.wrong();
            onMiss();
          }
        }}
      >
        {v ? <TrueMark /> : <FalseMark />}
        <span className={s.tfLabel}>{v ? 'True' : 'False'}</span>
        {right && <Sparkles />}
      </motion.button>
    );
  };
  return (
    <div className={s.challenge} data-beat="tf">
      <QHead who={cast} mood={m.mood} kicker="True or false?" q={beat.statement} />
      <div className={s.tfRow}>
        {card(true)}
        {card(false)}
      </div>
    </div>
  );
}

function WhyBeat({ beat, cast, solved, onSolve, onMiss }: { beat: Beat<'why'>; cast: CastId; solved: boolean; onSolve: BeatProps['onSolve']; onMiss: () => void }) {
  const m = useMood();
  return (
    <div className={s.challenge} data-beat="why">
      <QHead who={cast} mood={m.mood} kicker="Read between the lines" q={beat.q} />
      <Choices
        options={beat.options}
        right={beat.options[0]}
        solved={solved}
        onSolve={() => {
          m.right();
          onSolve();
        }}
        onMiss={() => {
          m.wrong();
          onMiss();
        }}
      />
    </div>
  );
}

function ChunkBeat({ beat, cast, solved, speaking, onSolve, onMiss }: { beat: Beat<'chunk'>; cast: CastId; solved: boolean; speaking: string | null; onSolve: BeatProps['onSolve']; onMiss: () => void }) {
  const m = useMood();
  const [wrong, setWrong] = useState<string[]>([]);
  const [shake, setShake] = useState<string | null>(null);
  return (
    <div className={s.challenge} data-beat="chunk" data-answer={beat.answer}>
      {isCast(beat.who) ? (
        <p className={s.challengeKicker}>Which part means “{beat.meaning}”?</p>
      ) : (
        <QHead who={cast} mood={m.mood} kicker={`Which part means “${beat.meaning}”?`} />
      )}
      <Speech who={beat.who} mood={m.mood} base={beat.mood} speaking={speaking}>
        <div className={s.hearBody}>
          <span className={s.chunks}>
          {beat.chunks.map((c) => {
            const right = solved && c === beat.answer;
            const bad = wrong.includes(c);
            return (
              <motion.button
                key={c}
                className={`${s.chunk} ${right ? s.chunkRight : ''} ${bad ? s.chunkBad : ''}`}
                disabled={solved || bad}
                whileTap={{ scale: 0.94 }}
                animate={shake === c ? { x: [0, -6, 6, -4, 4, 0] } : right ? { scale: [1, 1.08, 1] } : {}}
                transition={{ duration: 0.35 }}
                onClick={() => {
                  if (checkChunk(beat, c)) {
                    m.right();
                    onSolve(beat.sl, beat.who);
                  } else {
                    setWrong((w) => [...w, c]);
                    setShake(c);
                    m.wrong();
                    onMiss();
                  }
                }}
              >
                {c}
              </motion.button>
            );
          })}
        </span>
        {solved && (
          <motion.span className={s.en} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
            {beat.en}
          </motion.span>
        )}
        </div>
      </Speech>
    </div>
  );
}

function MissingBeat({ beat, cast, speaking, onSolve, onMiss }: { beat: Beat<'missing'>; cast: CastId; speaking: string | null; onSolve: BeatProps['onSolve']; onMiss: () => void }) {
  const m = useMood();
  const { before, after } = missingParts(beat);
  return (
    <div className={s.challenge} data-beat="missing">
      {isCast(beat.who) ? <p className={s.challengeKicker}>Select the missing phrase</p> : <QHead who={cast} mood={m.mood} kicker="Select the missing phrase" />}
      <Speech who={beat.who} mood={m.mood} base={beat.mood} speaking={speaking}>
        <span className={s.sl}>
          {before}
          <span className={`${s.blank} ${s.blankWide}`} aria-label="missing phrase" />
          {after}
        </span>
      </Speech>
      <Choices
        options={missingOptions(beat)}
        right={beat.phrase}
        solved={false}
        onSolve={() => {
          m.right();
          onSolve(beat.sl, beat.who);
        }}
        onMiss={() => {
          m.wrong();
          onMiss();
        }}
      />
    </div>
  );
}

function HearBeat({ beat, cast, active, speaking, onSolve, onMiss, setCheck }: { beat: Beat<'hear'>; cast: CastId; active: boolean; speaking: string | null; onSolve: BeatProps['onSolve']; onMiss: () => void; setCheck: BeatProps['setCheck'] }) {
  const m = useMood();
  const [byEar, setByEar] = useState(() => listenOk() && canSay(beat.sl));
  const tiles = useMemo(() => [...hearTiles(beat).map((text, id) => ({ id, text }))].sort(() => Math.random() - 0.5), [beat]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [bad, setBad] = useState(false);
  const voice = voiceOf(beat.who);
  const slots = hearWords(beat.sl).length;
  const play = (slow = false) => say(beat.sl, slow, voice);

  useEffect(() => {
    if (!active || !byEar) return;
    const t = setTimeout(() => play(), 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const check = () => {
    const words = placed.map((i) => tiles.find((t) => t.id === i)!.text);
    if (checkHear(beat, words)) {
      m.right();
      onSolve(beat.sl, beat.who);
    } else {
      setBad(true);
      m.wrong();
      onMiss();
      setTimeout(() => setBad(false), 700);
    }
  };
  // The footer button does the checking while this beat is live
  const checkRef = useRef(check);
  checkRef.current = check;
  const ready = placed.length > 0;
  useEffect(() => {
    if (!active) return;
    setCheck({ ready, run: () => checkRef.current() });
  }, [active, ready, setCheck]);
  useEffect(() => () => setCheck(null), [setCheck]);
  const name = isCast(beat.who) ? CAST[beat.who].name : beat.who === 'you' ? 'Alex' : 'the narrator';

  return (
    <div className={s.challenge} data-beat="hear" data-sl={beat.sl}>
      {isCast(beat.who) ? (
        <p className={s.challengeKicker}>{byEar ? 'Form the sentence you hear' : `Build what ${name} says`}</p>
      ) : (
        <QHead who={cast} mood={m.mood} kicker={byEar ? 'Form the sentence you hear' : `Build what ${name} says`} />
      )}
      {!byEar && <p className={s.challengeQ}>“{beat.en}”</p>}
      <Speech who={beat.who} mood={m.mood} base={beat.mood} speaking={speaking} tone={bad ? 'bad' : undefined}>
        <div className={s.hearRow}>
          {byEar && (
            <div className={s.hearPlay}>
              <button className={s.hearBtn} aria-label="Play the sentence" onClick={() => play()}>
                <SpeakerIcon size={24} color="#fff" />
              </button>
              <button className={s.hearSlow} aria-label="Play slowly" onClick={() => play(true)}>
                slow
              </button>
            </div>
          )}
          <motion.div className={s.hearSlots} animate={bad ? { x: [0, -8, 8, -5, 5, 0] } : {}} transition={{ duration: 0.35 }}>
            {placed.map((i) => (
              <motion.button
                layoutId={`hear-${beat.sl}-${i}`}
                key={i}
                className={`${s.word} ${s.hearTile}`}
                transition={{ type: 'spring', stiffness: 600, damping: 32 }}
                onClick={() => {
                  sfx.tap();
                  setPlaced((p) => p.filter((x) => x !== i));
                }}
              >
                {tiles.find((t) => t.id === i)!.text}
              </motion.button>
            ))}
            {Array.from({ length: Math.max(0, slots - placed.length) }, (_, k) => (
              <span key={'u' + k} className={s.hearBlank} />
            ))}
          </motion.div>
        </div>
      </Speech>
      <div className={s.wordBank}>
        {tiles.map((t) =>
          placed.includes(t.id) ? (
            <span key={t.id} className={`${s.word} ${s.wordGhost}`}>
              {t.text}
            </span>
          ) : (
            <motion.button
              layoutId={`hear-${beat.sl}-${t.id}`}
              key={t.id}
              className={`${s.word} ${s.hearTile}`}
              transition={{ type: 'spring', stiffness: 600, damping: 32 }}
              onClick={() => {
                sfx.select();
                setPlaced((p) => [...p, t.id]);
              }}
            >
              {t.text}
            </motion.button>
          ),
        )}
      </div>
      <div className={s.hearActions}>
        {byEar && (
          <button
            className={s.cantListen}
            onClick={() => {
              sfx.tap();
              stopSpeech();
              pauseListening();
              setByEar(false);
            }}
          >
            Can’t listen now
          </button>
        )}
      </div>
    </div>
  );
}
