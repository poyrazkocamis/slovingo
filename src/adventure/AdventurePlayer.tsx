/**
 * An adventure scene (content/adventures.ts, rules in ./engine.ts, art in ./scenes).
 *   intro card (goal + checklist) → the scene: tap hotspots on the backdrop. People open a chat sheet: their
 *   lines play in their own voice, then you tap one of 2–3 replies. An off reply gets an in-world reaction
 *   ("Prosim?" with a sad face, or an English thought) and you try again: no red X, no hearts, no timer.
 *   The board opens as a readable card, the vitrina lets you tap items to hear them, the coffee machine talks.
 *   Every required goal done → end card with stars (first-try replies) → results (XP, words into SRS).
 * Without audio, lines are shown for a reading time instead.
 */
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ADVENTURE_BY_ID, type AdvLine, type AdvNode, type AdvOption, type Adventure, type Hotspot } from '../content/adventures';
import { CAST, type CastId } from '../characters/names';
import { CastMember, type CastState } from '../characters/Cast';
import { HeadAvatar } from '../characters/HeadAvatar';
import { Zlatko } from '../characters/Zlatko';
import { Pic } from '../components/Pic';
import { Confetti } from '../components/Confetti';
import { Button } from '../components/ui/Button';
import { CheckIcon, CloseIcon } from '../components/icons';
import { Results } from '../lesson/Results';
import { hasAudio, say, stopSpeech, type VoiceId } from '../lib/speech';
import { sfx } from '../lib/sound';
import { useGame, type LessonSummary } from '../store/game';
import { useSpeakingVoice } from '../stories/useSpeakingVoice';
import { hashSeed } from '../stories/call';
import { SCENES } from './scenes';
import { ADVENTURE_BONUS_XP, adventureXp, bonusDone, chatFor, endNode, firstTries, hotspotById, isComplete, leaveChat, nodeById, openHotspot, optionOrder, reply, starsFor, startAdventure, type AdvState } from './engine';
import s from './Adventure.module.css';

type Phase = 'intro' | 'play' | 'done';
const voiceOf = (who: AdvLine['who']): VoiceId => (who === 'you' || who === 'think' ? 'narrator' : who);

export function AdventurePlayer({ adventureId, onExit }: { adventureId: string; onExit: () => void }) {
  const adv = ADVENTURE_BY_ID[adventureId];
  const art = SCENES[adv.backdrop];
  const finishAdventure = useGame((g) => g.finishAdventure);
  const prevBest = useGame((g) => g.adventureStars?.[adv.id] ?? 0);
  const audioOn = useMemo(() => hasAudio(), []);
  const speaking = useSpeakingVoice();

  const [phase, setPhase] = useState<Phase>('intro');
  const [st, setSt] = useState<AdvState>(startAdventure);
  const [line, setLine] = useState<AdvLine | null>(null); // what the person in the chat is saying
  const [asking, setAsking] = useState(false); // replies are open
  const [busy, setBusy] = useState(false);
  const [showEn, setShowEn] = useState(false);
  const [mine, setMine] = useState<string | null>(null);
  const [react, setReact] = useState<AdvLine | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [moods, setMoods] = useState<Partial<Record<CastId, CastState>>>({});
  const [toast, setToast] = useState<{ h: Hotspot; line: AdvLine } | null>(null);
  const [card, setCard] = useState<Hotspot | null>(null); // read / pick sheet
  const [justDone, setJustDone] = useState<string | null>(null);
  const [english, setEnglish] = useState(false);
  const [summary, setSummary] = useState<LessonSummary | null>(null);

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

  /** Speaks a line in a voice; without audio, waits a reading time. */
  const speak = (text: string, voice: VoiceId, token: number, done: () => void) => {
    if (!audioOn) return later(() => run.current === token && done(), Math.max(1300, text.length * 55));
    say(text, false, voice, () => run.current === token && done());
  };

  const mood = (who: CastId, m: CastState, ms?: number) => {
    setMoods((x) => ({ ...x, [who]: m }));
    if (ms) later(() => setMoods((x) => (x[who] === m ? { ...x, [who]: 'idle' } : x)), ms);
  };

  /** Marks newly completed goals with a pop. */
  const celebrateGoals = (before: AdvState, after: AdvState) => {
    const fresh = after.goals.filter((g) => !before.goals.includes(g));
    if (!fresh.length) return;
    later(() => {
      sfx.combo(after.goals.length + 2);
      setJustDone(fresh[fresh.length - 1]);
      later(() => setJustDone(null), 1400);
    }, 250);
  };

  /** Plays a node's lines one after another, then opens its replies (or a Continue for a closing node). */
  const playNode = (state: AdvState) => {
    stopSpeech();
    const token = ++run.current;
    const n = nodeById(adv, state.node);
    setSt(state);
    setMine(null);
    setReact(null);
    setShowEn(false);
    setAsking(false);
    if (!n) return;
    const step = (i: number) => {
      if (run.current !== token) return;
      const l = n.lines[i];
      if (!l) {
        setBusy(false);
        setAsking(true);
        return;
      }
      setBusy(true);
      setLine(l);
      setShowEn(false);
      const who = l.who !== 'you' && l.who !== 'think' && l.who !== 'narrator' ? l.who : null;
      if (who) mood(who, 'talking');
      speak(l.sl ?? '', voiceOf(l.who), token, () => {
        if (who) mood(who, l.mood === 'happy' ? 'happy' : 'idle', 900);
        later(() => step(i + 1), 450);
      });
    };
    if (!n.lines.length) setLine(null);
    step(0);
  };

  const finishChatIfDone = (state: AdvState) => {
    setSt(state);
    setLine(null);
    setAsking(false);
    setMine(null);
    if (isComplete(adv, state)) later(() => (sfx.complete(), setPhase('done')), 700);
  };

  const tapHotspot = (h: Hotspot) => {
    if (phase !== 'play' || st.node || busy) return;
    sfx.tap();
    setToast(null);
    const next = openHotspot(adv, st, h.id);
    celebrateGoals(st, next);
    if (h.kind === 'talk') {
      if (next.node) {
        setNote(null);
        playNode(next);
        return;
      }
      setSt(next);
      if (h.idle && h.who) {
        const token = ++run.current;
        setToast({ h, line: h.idle });
        mood(h.who, 'talking');
        speak(h.idle.sl ?? '', voiceOf(h.idle.who), token, () => {
          mood(h.who!, 'happy', 900);
          later(() => setToast((t) => (t?.h.id === h.id ? null : t)), 1200);
        });
      }
      return;
    }
    setSt(next);
    if (h.kind === 'listen' && h.line) {
      const token = ++run.current;
      setToast({ h, line: h.line });
      speak(h.line.sl ?? '', voiceOf(h.line.who), token, () => later(() => setToast((t) => (t?.h.id === h.id ? null : t)), 1600));
      return;
    }
    setCard(h);
    if (isComplete(adv, next)) later(() => setPhase('done'), 700);
  };

  const pick = (o: AdvOption) => {
    if (busy || !st.node) return;
    const res = reply(adv, st, o.sl);
    if (!res) return;
    const token = ++run.current;
    const who = hotspotById(adv, st.with ?? '')?.who;
    setBusy(true);
    setNote(null);
    if (res.tag === 'off') {
      sfx.pop();
      setSt(res.state);
      setReact(res.react);
      const reactWho = res.react.who !== 'think' && res.react.who !== 'you' && res.react.who !== 'narrator' ? res.react.who : null;
      if (reactWho) mood(reactWho, 'sad');
      later(() => {
        if (run.current !== token) return;
        const done = () =>
          later(() => {
            if (run.current !== token) return;
            if (reactWho) mood(reactWho, 'idle');
            setNote(res.note ?? null);
            setBusy(false);
          }, 500);
        if (res.react.sl && res.react.who !== 'think') speak(res.react.sl, voiceOf(res.react.who), token, done);
        else later(done, 1400);
      }, 250);
      return;
    }
    sfx.correct();
    setMine(o.sl);
    setReact(null);
    setAsking(false);
    celebrateGoals(st, res.state);
    if (who) mood(who, 'happy', 1200);
    speak(o.sl, 'narrator', token, () =>
      later(() => {
        if (run.current !== token) return;
        setNote(res.tag === 'acceptable' ? (res.note ?? null) : null);
        if (res.state.node) playNode(res.state);
        else {
          setBusy(false);
          finishChatIfDone(res.state);
        }
      }, 400),
    );
  };

  const closeNode = () => {
    sfx.tap();
    stopAll();
    setBusy(false);
    setNote(null);
    finishChatIfDone(endNode(adv, st));
  };

  const walkAway = () => {
    sfx.tap();
    stopAll();
    setBusy(false);
    setNote(null);
    setReact(null);
    finishChatIfDone(leaveChat(st));
  };

  const start = () => {
    sfx.whoosh();
    setPhase('play');
  };

  const quit = () => {
    sfx.tap();
    stopAll();
    onExit();
  };

  const { replies, firstTime } = firstTries(st);
  const stars = starsFor(st);
  const bonus = bonusDone(adv, st);
  const xp = adventureXp(stars, bonus);

  const finish = () => {
    sfx.tap();
    stopAll();
    setSummary(finishAdventure({ id: adv.id, stars, xp, replies, firstTime, offs: st.offs, words: adv.learn }).summary);
  };

  if (summary)
    return (
      <div className={s.screen} data-phase="results">
        <Results
          summary={summary}
          accuracy={replies ? firstTime / replies : 1}
          maxCombo={0}
          practice={false}
          heading={adv.outro}
          message={`${stars} ${stars === 1 ? 'star' : 'stars'}. ${st.offs === 0 ? 'Every reply worked first time!' : `${firstTime} of ${replies} replies fitted first time.`}`}
          onDone={onExit}
        />
      </div>
    );

  const node = nodeById(adv, st.node);
  const chatWho = hotspotById(adv, st.with ?? '')?.who ?? null;
  const paid = !!adv.spend && st.goals.includes(adv.spend.goal);
  const wallet = adv.budget !== undefined ? adv.budget - (paid ? adv.spend!.amount : 0) : null;
  const nextGoal = adv.goals.find((g) => !g.bonus && !st.goals.includes(g.id)) ?? adv.goals.find((g) => !st.goals.includes(g.id));

  return (
    <div className={s.screen} data-phase={phase}>
      {/* ───── top: close, goal, wallet, checklist ───── */}
      <div className={s.top}>
        <div className={s.topRow}>
          <button className={s.close} onClick={quit} aria-label="Leave the adventure">
            <CloseIcon size={26} />
          </button>
          <p className={s.goal}>{adv.goal}</p>
          {wallet !== null && (
            <motion.span key={wallet} className={s.wallet} initial={{ scale: 1.3 }} animate={{ scale: 1 }} data-testid="adv-wallet">
              <span className={s.coin} aria-hidden>
                €
              </span>
              {wallet} €
            </motion.span>
          )}
        </div>
        <button className={s.chips} onClick={() => (sfx.tap(), setEnglish((v) => !v))} aria-label="Goals (tap for English)" data-testid="adv-goals">
          {adv.goals.map((g) => {
            const done = st.goals.includes(g.id);
            return (
              <motion.span
                key={g.id}
                className={`${s.chip} ${g.bonus ? s.chipBonus : ''} ${done ? s.chipDone : ''}`}
                data-done={done || undefined}
                animate={justDone === g.id ? { scale: [1, 1.25, 0.95, 1.05, 1] } : { scale: 1 }}
                transition={{ duration: 0.5 }}
              >
                <span className={s.tick}>{g.bonus ? <StarGlyph size={14} color={done ? '#fff' : undefined} /> : done ? <CheckIcon size={13} color="#fff" /> : null}</span>
                {g.bonus ? <span className={s.srOnly}>Bonus: {g.en}</span> : english ? g.en : g.sl}
              </motion.span>
            );
          })}
        </button>
      </div>

      {/* ───── the scene ───── */}
      <div className={s.sceneWrap}>
        <div className={s.scene} data-testid="adv-scene">
          <div className={s.layer}>
            <art.Back adventure={adv} />
          </div>
          {art.cast
            .filter((c) => c.layer === 'back')
            .map((c) => (
              <Sprite key={c.who} c={c} state={speaking === c.who ? 'talking' : (moods[c.who] ?? 'idle')} />
            ))}
          <div className={s.layer}>
            <art.Front adventure={adv} paid={paid} />
          </div>
          {art.cast
            .filter((c) => c.layer === 'front')
            .map((c) => (
              <Sprite key={c.who} c={c} state={speaking === c.who ? 'talking' : (moods[c.who] ?? 'idle')} />
            ))}
          <AnimatePresence>
          {phase === 'play' &&
            !st.node &&
            !card &&
            adv.hotspots.map((h) => (
              <HotspotPin key={h.id} h={h} seen={st.seen.includes(h.id)} active={!st.node && !busy} onTap={() => tapHotspot(h)} hasChat={!!chatFor(adv, st, h.id)} />
            ))}
          </AnimatePresence>
          <AnimatePresence>
            {toast && (
              <motion.div
                key={toast.h.id + toast.line.en}
                className={s.toast}
                style={{ left: `${Math.min(70, Math.max(30, (toast.h.pin ?? toast.h).x))}%`, top: `${Math.max(3, (toast.h.pin ?? toast.h).y - 17)}%` }}
                initial={{ opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6 }}
                data-testid="adv-toast"
              >
                <b>{toast.line.sl}</b>
                <span>{toast.line.en}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* hint strip under the scene */}
        {phase === 'play' && !st.node && (
          <motion.div className={s.hint} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key={nextGoal?.id ?? 'free'}>
            <span className={s.hintZ}>
              <Zlatko state="idle" size={64} />
            </span>
            <p className={s.hintText}>{nextGoal?.hint ?? adv.hint}</p>
          </motion.div>
        )}
      </div>

      {/* ───── chat sheet ───── */}
      <AnimatePresence>
        {phase === 'play' && node && chatWho && (
          <ChatSheet
            key="chat"
            adv={adv}
            node={node}
            who={chatWho}
            line={line}
            showEn={showEn}
            onToggleEn={() => (sfx.tap(), setShowEn((v) => !v))}
            speaking={speaking === chatWho}
            mine={mine}
            react={react}
            note={note}
            asking={asking}
            busy={busy}
            tried={st.tried}
            onPick={pick}
            onClose={closeNode}
            onLeave={walkAway}
          />
        )}
      </AnimatePresence>

      {/* ───── read / pick cards ───── */}
      <AnimatePresence>{card && <InfoCard key={card.id} h={card} onClose={() => (sfx.tap(), stopSpeech(), setCard(null))} />}</AnimatePresence>

      {/* ───── intro ───── */}
      <AnimatePresence>
        {phase === 'intro' && (
          <motion.div key="intro" className={s.veil} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className={s.introCard} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 360, damping: 30 }} data-testid="adv-intro">
              <span className={s.kicker}>Adventure</span>
              <h1 className={s.introTitle}>{adv.title}</h1>
              <p className={s.introGoal}>{adv.goal}</p>
              <ul className={s.introList}>
                {adv.goals.map((g) => (
                  <li key={g.id} className={g.bonus ? s.introBonus : ''}>
                    <span className={s.introTick}>{g.bonus ? <StarGlyph size={14} /> : null}</span>
                    <b>{g.sl}</b>
                    <span className={s.introEn}>{g.en.replace(/^Bonus: /, '')}</span>
                    {g.bonus && <em>bonus</em>}
                  </li>
                ))}
              </ul>
              <p className={s.introNote}>No hearts, no timer. Tap people and things to explore. Do the goals in any order.</p>
              <Button block onClick={start} silent>
                Let’s go
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ───── end card ───── */}
      <AnimatePresence>
        {phase === 'done' && (
          <motion.div key="done" className={s.veil} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Confetti />
            <motion.div className={s.endCard} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 26, delay: 0.15 }} data-testid="adv-end">
              <span className={s.endZ}>
                <Zlatko state="celebrate" size={110} />
              </span>
              <span className={s.kicker}>Goal complete</span>
              <h1 className={s.introTitle}>{adv.outro}</h1>
              <div className={s.stars} data-stars={stars}>
                {[1, 2, 3].map((i) => (
                  <motion.span
                    key={i}
                    initial={{ scale: 0, rotate: -40 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 14, delay: 0.45 + i * 0.22 }}
                    onAnimationStart={() => i <= stars && later(() => sfx.combo(i + 3), 450 + i * 220)}
                  >
                    <BigStar on={i <= stars} />
                  </motion.span>
                ))}
              </div>
              <ul className={s.endStats}>
                <li>
                  <b>
                    {firstTime}/{replies}
                  </b>
                  replies fitted first time
                </li>
                {adv.goals
                  .filter((g) => g.bonus)
                  .map((g) => (
                    <li key={g.id} className={st.goals.includes(g.id) ? '' : s.statOff}>
                      <b>{st.goals.includes(g.id) ? `+${ADVENTURE_BONUS_XP} XP` : 'missed'}</b>
                      {g.en.replace(/^Bonus: /, 'Bonus: ')}
                    </li>
                  ))}
                {prevBest > 0 && (
                  <li>
                    <b>{prevBest}★</b>
                    your best before
                  </li>
                )}
              </ul>
              <Button block variant="success" onClick={finish} silent>
                Continue  +{xp} XP
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ───────────── pieces ───────────── */

function Sprite({ c, state }: { c: { who: CastId; x: number; bottom: number; size: number }; state: CastState }) {
  // CastMember is size wide and size*170/160 tall; place by centre x and baseline, in % of the 375×500 box
  const w = c.size;
  const hPct = ((w * 375) / 500) * (170 / 160);
  return (
    <div className={s.sprite} style={{ left: `${c.x - w / 2}%`, top: `${c.bottom - hPct}%`, width: `${w}%`, height: `${hPct}%` }}>
      <FitCast who={c.who} state={state} />
    </div>
  );
}

/** CastMember wants a pixel size: measure the box once and on resize. */
function FitCast({ who, state }: { who: CastId; state: CastState }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} style={{ width: '100%', height: '100%' }}>{w > 0 && <CastMember who={who} state={state} size={w} />}</div>;
}

function HotspotPin({ h, seen, active, hasChat, onTap }: { h: Hotspot; seen: boolean; active: boolean; hasChat: boolean; onTap: () => void }) {
  const r = h.r ?? 10;
  const pulse = active && (h.kind === 'talk' ? hasChat : !seen);
  const pin = h.pin ?? { x: h.x, y: h.y - (r * 375) / 500 };
  const label = `${h.kind === 'talk' ? 'Talk to' : h.kind === 'read' ? 'Read' : h.kind === 'listen' ? 'Listen to' : 'Look at'} ${h.label}`;
  return (
    <>
      {/* the big invisible target over the person or thing */}
      <button
        className={s.hotArea}
        style={{ left: `${Math.max(0, h.x - r)}%`, top: `calc(${h.y}% - ${(r * 375) / 500}%)`, width: `${Math.min(r * 2, 100 - Math.max(0, h.x - r))}%`, height: `${((r * 2 * 375) / 500)}%` }}
        onClick={onTap}
        onMouseDown={(e) => e.preventDefault()}
        disabled={!active}
        aria-hidden
        tabIndex={-1}
        data-hotspot-area={h.id}
      />
      {/* the pin with its label */}
      <motion.button
        className={s.hot}
        style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
        onClick={onTap}
        disabled={!active}
        aria-label={label}
        data-hotspot={h.id}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
      >
        <span className={`${s.pin} ${pulse ? s.pinPulse : ''} ${seen && !pulse ? s.pinSeen : ''}`}>
          <KindGlyph kind={h.kind} />
        </span>
        <span className={s.pinLabel}>{h.label}</span>
      </motion.button>
    </>
  );
}

function ChatSheet(p: {
  adv: Adventure;
  node: AdvNode;
  who: CastId;
  line: AdvLine | null;
  showEn: boolean;
  onToggleEn: () => void;
  speaking: boolean;
  mine: string | null;
  react: AdvLine | null;
  note: string | null;
  asking: boolean;
  busy: boolean;
  tried: string[];
  onPick: (o: AdvOption) => void;
  onClose: () => void;
  onLeave: () => void;
}) {
  const { adv, node, who, line, react } = p;
  const order = useMemo(() => optionOrder(node.options ?? [], hashSeed(adv.id + node.id)), [adv.id, node]);
  const [shake, setShake] = useState<string | null>(null);
  const confused = !!react && react.who !== 'think';
  return (
    <motion.div className={s.sheet} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '105%' }} transition={{ type: 'spring', stiffness: 400, damping: 38 }} data-testid="adv-chat">
      <div className={s.sheetHead}>
        <motion.span className={s.sheetFace} animate={{ rotate: confused ? -8 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
          <HeadAvatar who={who} mood={confused ? 'sad' : p.speaking ? 'talking' : (line?.mood ?? 'neutral')} speaking={p.speaking} size={52} />
          <AnimatePresence>
            {confused && (
              <motion.span key="huh" className={s.huh} initial={{ scale: 0 }} animate={{ scale: 1, rotate: 8 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 520, damping: 16 }}>
                ?
              </motion.span>
            )}
          </AnimatePresence>
        </motion.span>
        <span className={s.sheetWho}>
          <b>{CAST[who].name}</b>
          <span>{who === 'marta' || who === 'gregor' ? 'Use vi: polite' : 'Use ti: friendly'}</span>
        </span>
        <button className={s.leave} onClick={p.onLeave} aria-label="Walk away">
          <CloseIcon size={22} />
        </button>
      </div>

      <div className={s.talk}>
        <AnimatePresence mode="popLayout">
          {react ? (
            react.who === 'think' ? (
              <motion.div key={'t' + react.en} className={s.think} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} data-testid="adv-think">
                <span className={s.thinkTag}>You think…</span>
                {react.en}
              </motion.div>
            ) : (
              <Bubble key={'r' + react.sl + p.tried.length} sl={react.sl ?? ''} en={react.en} showEn huh />
            )
          ) : p.mine ? (
            <Bubble key={'m' + p.mine} sl={p.mine} mine />
          ) : line ? (
            <Bubble key={'l' + line.sl} sl={line.sl ?? ''} en={line.en} showEn={p.showEn} onTap={p.onToggleEn} />
          ) : null}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {p.note && (
          <motion.p key={p.note} className={s.note} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} data-testid="adv-note">
            {p.note}
          </motion.p>
        )}
      </AnimatePresence>

      {node.options?.length ? (
        <motion.div className={s.replies} animate={{ opacity: p.asking ? 1 : 0.35 }} data-testid="adv-replies">
          <p className={s.prompt}>{node.prompt}</p>
          {order.map((o) => {
            const off = p.tried.includes(o.sl);
            return (
              <motion.button
                key={o.sl}
                className={`${s.option} ${off ? s.optionOff : ''}`}
                disabled={!p.asking || p.busy || off}
                data-off={off || undefined}
                animate={shake === o.sl ? { x: [0, -7, 7, -4, 4, 0] } : {}}
                transition={{ duration: 0.35 }}
                onClick={() => {
                  if (o.tag === 'off') setShake(o.sl);
                  p.onPick(o);
                }}
              >
                {o.sl}
              </motion.button>
            );
          })}
        </motion.div>
      ) : (
        <div className={s.replies}>
          <Button block onClick={p.onClose} disabled={p.busy} silent>
            Continue
          </Button>
        </div>
      )}
    </motion.div>
  );
}

function Bubble({ sl, en, showEn, mine, huh, onTap }: { sl: string; en?: string; showEn?: boolean; mine?: boolean; huh?: boolean; onTap?: () => void }) {
  return (
    <motion.button
      layout
      className={`${s.bubble} ${mine ? s.bubbleMine : ''} ${huh ? s.bubbleHuh : ''}`}
      onClick={onTap}
      tabIndex={onTap ? 0 : -1}
      initial={{ y: 10, opacity: 0, scale: 0.96 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -6, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 480, damping: 30 }}
      data-testid={huh ? 'adv-huh' : mine ? 'adv-mine' : 'adv-line'}
    >
      {mine && <span className={s.youTag}>You</span>}
      <b className={s.bubbleSl}>{sl}</b>
      {en && (showEn ? <span className={s.bubbleEn}>{en}</span> : <span className={s.bubbleHint}>Tap for English</span>)}
    </motion.button>
  );
}

function InfoCard({ h, onClose }: { h: Hotspot; onClose: () => void }) {
  const [heard, setHeard] = useState<string[]>([]);
  const hear = (sl: string) => {
    sfx.select();
    setHeard((x) => (x.includes(sl) ? x : [...x, sl]));
    if (hasAudio()) say(sl, false, 'narrator');
  };
  return (
    <motion.div className={s.veil} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      {h.card ? (
        <motion.div className={s.board} onClick={(e) => e.stopPropagation()} initial={{ scale: 0.8, rotate: -3, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 24 }} data-testid="adv-board">
          <div className={s.boardInner}>
            <p className={s.boardTitle}>{h.card.title}</p>
            <p className={s.boardSub}>{h.card.en} · tap a line to hear it</p>
            {h.card.rows.map((r) => (
              <button key={r.sl} className={s.boardRow} onClick={() => hear(r.sl)}>
                <span>
                  <b>{r.sl}</b>
                  <em>{r.en}</em>
                </span>
                <i>{r.price}</i>
              </button>
            ))}
          </div>
          <Button block variant="gold" onClick={onClose}>
            Got it
          </Button>
        </motion.div>
      ) : (
        <motion.div className={s.pickCard} onClick={(e) => e.stopPropagation()} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }} data-testid="adv-pick">
          <span className={s.kicker}>{h.label}</span>
          <p className={s.pickTitle}>What’s in the case? Tap to hear.</p>
          <div className={s.pickGrid}>
            {(h.items ?? []).map((it) => (
              <motion.button key={it.sl} className={`${s.pickItem} ${heard.includes(it.sl) ? s.pickHeard : ''}`} onClick={() => hear(it.sl)} whileTap={{ scale: 0.94 }}>
                {it.pic && <Pic id={it.pic} size={64} />}
                <b>{it.sl}</b>
                <span>{heard.includes(it.sl) ? it.en : '?'}</span>
              </motion.button>
            ))}
          </div>
          <Button block onClick={onClose}>
            Done
          </Button>
        </motion.div>
      )}
    </motion.div>
  );
}

/* ───────────── glyphs (flat, our style) ───────────── */

function KindGlyph({ kind }: { kind: Hotspot['kind'] }) {
  const c = 'var(--soca-shadow)';
  if (kind === 'talk')
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
        <path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-6l-4.6 3.5c-.7.5-1.6 0-1.6-.8V18H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" fill={c} />
        <circle cx="8" cy="11" r="1.6" fill="#fff" />
        <circle cx="12" cy="11" r="1.6" fill="#fff" />
        <circle cx="16" cy="11" r="1.6" fill="#fff" />
      </svg>
    );
  if (kind === 'read')
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
        <rect x="3" y="3.5" width="18" height="17" rx="3.5" fill={c} />
        <rect x="6.5" y="8" width="8" height="2.4" rx="1.2" fill="#fff" />
        <rect x="6.5" y="12.6" width="11" height="2.4" rx="1.2" fill="#fff" />
        <rect x="16" y="8" width="2" height="2.4" rx="1" fill="#fff" />
      </svg>
    );
  if (kind === 'listen')
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
        <path d="M3 9.5h3.6L11.4 5c.7-.6 1.6-.1 1.6.8v12.4c0 .9-.9 1.4-1.6.8L6.6 14.5H3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" fill={c} />
        <path d="M16 8.5a5 5 0 0 1 0 7M18.8 5.8a9 9 0 0 1 0 12.4" stroke={c} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </svg>
    );
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <path d="M9 3.5c1 0 1.8.8 1.8 1.8v6.2l.2-.1V8.8c0-1 .8-1.8 1.8-1.8s1.8.8 1.8 1.8v2.4c0-1 .8-1.8 1.8-1.8s1.8.8 1.8 1.8v1.2c0-.9.7-1.6 1.6-1.6.9 0 1.6.7 1.6 1.6v3.4c0 3.8-3 6.7-6.8 6.7h-1.3c-2.2 0-4.2-1.1-5.4-2.9l-3.3-5c-.5-.8-.3-1.9.5-2.4.8-.5 1.8-.3 2.4.4l1.3 1.6V5.3c0-1 .8-1.8 1.8-1.8Z" fill={c} />
    </svg>
  );
}

function StarGlyph({ size = 14, color = 'var(--gold-deep)' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2.2c.4 0 .8.2 1 .6l2.5 5.1 5.6.8c.9.1 1.3 1.3.6 1.9l-4 4 .9 5.6c.2.9-.8 1.6-1.6 1.2L12 18.7l-5 2.7c-.8.4-1.8-.3-1.6-1.2l.9-5.6-4-4c-.7-.6-.3-1.8.6-1.9l5.6-.8L11 2.8c.2-.4.6-.6 1-.6Z" fill={color} />
    </svg>
  );
}

function BigStar({ on }: { on: boolean }) {
  const d = 'M32 5c1.1 0 2.1.6 2.6 1.6l6.7 13.6 15 2.2c2.4.3 3.4 3.3 1.6 5L47.1 38l2.6 14.9c.4 2.4-2.1 4.2-4.2 3.1L32 49l-13.5 7c-2.1 1.1-4.6-.7-4.2-3.1L16.9 38 6.1 27.4c-1.8-1.7-.8-4.7 1.6-5l15-2.2 6.7-13.6C29.9 5.6 30.9 5 32 5Z';
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <path d={d} fill={on ? 'var(--gold-shadow)' : '#d5dcde'} transform="translate(0 3)" />
      <path d={d} fill={on ? 'var(--gold)' : '#e3e7e8'} />
      {on && <path d="M24 20.5l3.4-6.6c.4-.8 1.6-.6 1.7.3.1.4 0 .8-.2 1.1l-3 5.9c-.4.8-1.6.6-1.8-.3 0-.1 0-.3-.1-.4Z" fill="#fff" opacity=".7" />}
    </svg>
  );
}

