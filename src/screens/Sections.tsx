import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../store/game';
import { sectionProgress, type SectionProgress, type SectionState } from '../engine/sections';
import { unitPalette, type UnitColor } from '../content/unitColors';
import { Zlatko } from '../characters/Zlatko';
import { MASCOT_NAME } from '../characters/names';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Button } from '../components/ui/Button';
import { ArrowLeftIcon, CheckIcon, LockIcon, SpeakerIcon } from '../components/icons';
import { canSay, hasAudio, say, stopSpeech } from '../lib/speech';
import { hasClip } from '../lib/clips';
import { navigate } from '../lib/router';
import { sfx } from '../lib/sound';
import s from './Sections.module.css';

/** One colour per CEFR section, from the unit palette (tokens.css). */
const SECTION_COLOR: Record<number, UnitColor> = { 1: 'soca', 2: 'alpine', 3: 'terracotta', 4: 'teran' };

const STATE_LABEL: Record<SectionState, string> = {
  done: 'Complete',
  current: 'You are here',
  next: 'Up next',
  ahead: 'The trail ahead',
};

/** Sections page (#/sections): every CEFR section with its progress and Zlatko's "I can…" line. */
export default function Sections({ onBack }: { onBack: () => void }) {
  const lessons = useGame((g) => g.lessons);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const progress = useMemo(() => sectionProgress(lessons), [lessons]);
  const [speaking, setSpeaking] = useState<number | null>(null);
  useEffect(() => () => stopSpeech(), []);

  return (
    <div className="screen">
      <div className={s.top}>
        <button
          className={s.back}
          aria-label="Back to the map"
          onClick={() => {
            sfx.tap();
            onBack();
          }}
        >
          <ArrowLeftIcon size={26} color="var(--ink-soft)" />
        </button>
        <p className={s.topTitle}>Sections</p>
        <span className={s.back} aria-hidden />
      </div>
      <div className={`scroll ${s.scroll}`}>
        {progress.map((p, i) => (
          <SectionCard
            key={p.section.index}
            p={p}
            delay={i * 0.06}
            cosmetic={cosmetic}
            speaking={speaking === p.section.index}
            onSpeak={(on) => setSpeaking(on ? p.section.index : null)}
          />
        ))}
        <p className={s.foot}>Each section ends at a CEFR level, the European scale from A1 (first steps) to B2 (independent).</p>
      </div>
    </div>
  );
}

function SectionCard({ p, delay, cosmetic, speaking, onSpeak }: { p: SectionProgress; delay: number; cosmetic: ReturnType<typeof useGame.getState>['cosmeticEquipped']; speaking: boolean; onSpeak: (on: boolean) => void }) {
  const { section, state } = p;
  const [open, setOpen] = useState(false);
  const pal = unitPalette(SECTION_COLOR[section.index] ?? 'soca');
  const muted = state === 'ahead' || state === 'next';
  const audio = hasAudio() && (hasClip(section.ican.sl, 'zlatko') || canSay(section.ican.sl));

  const tapBubble = () => {
    sfx.tap();
    setOpen(true);
    if (!audio) return;
    onSpeak(true);
    say(section.ican.sl, false, 'zlatko', () => onSpeak(false));
  };

  return (
    <motion.section
      className={`${s.card} ${state === 'current' ? s.current : ''}`}
      style={state === 'current' ? { borderColor: pal.base, boxShadow: `0 5px 0 ${pal.shadow}` } : undefined}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 380, damping: 30 }}
    >
      <div className={s.head}>
        <span
          className={s.badge}
          style={muted ? undefined : { background: pal.base, color: pal.ink, boxShadow: `0 4px 0 ${pal.shadow}` }}
          aria-label={`CEFR level ${section.cefr}`}
        >
          {section.cefr}
          {state === 'done' && (
            <span className={s.badgeCheck}>
              <CheckIcon size={14} color="#fff" />
            </span>
          )}
        </span>
        <div className={s.headText}>
          <p className={s.kicker}>
            Section {section.index} · <span style={{ color: state === 'current' ? pal.label : undefined }}>{STATE_LABEL[state]}</span>
          </p>
          <h2 className={s.title}>{section.title}</h2>
        </div>
      </div>

      <div className={s.speech}>
        <div className={s.mascot}>
          <Zlatko state={speaking ? 'talking' : state === 'done' ? 'happy' : 'idle'} size={86} cosmetic={cosmetic} voices={['zlatko']} />
        </div>
        <button className={s.bubble} onClick={tapBubble} aria-label={`${section.ican.sl}. ${open ? section.ican.en : 'Tap for English'}`}>
          <span className={s.bubbleTop}>
            {audio && (
              <span className={s.speaker} style={{ background: pal.base, boxShadow: `0 3px 0 ${pal.shadow}` }}>
                <SpeakerIcon size={18} color={pal.ink} />
              </span>
            )}
            <span className={s.sl}>{section.ican.sl}</span>
          </span>
          <AnimatePresence initial={false} mode="wait">
            {open ? (
              <motion.span key="en" className={s.en} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {section.ican.en}
              </motion.span>
            ) : (
              <motion.span key="hint" className={s.hint} exit={{ opacity: 0 }}>
                Tap for English
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>

      <p className={s.desc}>{section.description}</p>

      {p.total > 0 ? (
        <div className={s.progress}>
          <div className={s.bar}>
            <ProgressBar value={p.fraction} color={state === 'done' ? 'gold' : 'alpine'} height={14} glint={p.fraction > 0} />
          </div>
          <span className={s.count} aria-label={`${p.done} of ${p.total} lessons`}>
            {p.done}/{p.total}
          </span>
        </div>
      ) : (
        <p className={s.ahead}>
          <LockIcon size={20} /> {MASCOT_NAME} is still scouting this trail.
        </p>
      )}
      {p.total > 0 && (
        <p className={s.meta}>
          {p.unitsDone} of {p.units.length} units finished
        </p>
      )}

      {state === 'current' && (
        <Button block onClick={() => navigate('/')}>
          {p.done > 0 ? 'Continue' : 'Start'}
        </Button>
      )}
      {state === 'done' && (
        <Button block variant="white" onClick={() => navigate('/')}>
          Review on the map
        </Button>
      )}
    </motion.section>
  );
}
