import { AnimatePresence, motion } from 'motion/react';
import { GlossText } from '../components/Gloss';
import { useState } from 'react';
import { useGame } from '../store/game';
import { DAILY_GOALS } from '../lib/xp';
import { navigate } from '../lib/router';
import { sfx } from '../lib/sound';
import { Zlatko, type ZlatkoState } from '../characters/Zlatko';
import { MASCOT_NAME } from '../characters/names';
import { Button } from '../components/ui/Button';
import { Scene } from '../components/Scenes';
import { Confetti } from '../components/Confetti';
import s from './Onboarding.module.css';

const STEPS = 4;

export default function Onboarding() {
  const setOnboarded = useGame((g) => g.setOnboarded);
  const already = useGame((g) => g.onboarded);
  const current = useGame((g) => g.dailyGoal);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const savedName = useGame((g) => g.name);
  const setName = useGame((g) => g.setName);
  const [name, setNameDraft] = useState(savedName);
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState(current || 20);
  const [mood, setMood] = useState<ZlatkoState>('celebrate');

  const next = () => {
    if (step === 1) setName(name);
    sfx.whoosh();
    setMood(step === 0 ? 'talking' : 'happy');
    setStep((n) => n + 1);
  };

  const finish = () => {
    setOnboarded(goal);
    navigate(already ? '/' : '/lesson/u1l1');
  };

  return (
    <div className={s.wrap}>
      <div className={s.dots}>
        {Array.from({ length: STEPS }).map((_, i) => (
          <motion.span key={i} className={s.dot} animate={{ width: i === step ? 28 : 10, background: i <= step ? 'var(--soca)' : 'var(--line)' }} />
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.div key="s0" className={s.step} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '52%', pointerEvents: 'none' }}>
              <Confetti count={30} originY={0.5} />
            </div>
            <motion.div className={s.bubble} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.5, type: 'spring', stiffness: 400, damping: 18 }}>
              <GlossText text={`{Živjo|Hi}! I'm ${MASCOT_NAME}!`} />
            </motion.div>
            <motion.div initial={{ y: 300 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 140, damping: 14 }}>
              <Zlatko state={mood} size={210} cosmetic={cosmetic} />
            </motion.div>
            <h1 className={s.title}>Your guide to Slovenian</h1>
            <p className={s.text}>
              I'm a golden-horned chamois from the Triglav legend. Together we'll hike from Ljubljana to your new home in Maribor, one bite-sized lesson at a time.
            </p>
          </motion.div>
        )}
        {step === 1 && (
          <motion.div key="sname" className={s.step} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}>
            <div className={s.row}>
              <Zlatko state={name.trim() ? 'happy' : 'talking'} size={110} cosmetic={cosmetic} />
              <div className={s.bubbleSide}>
                {name.trim() ? <GlossText text={`{Živjo|Hi}, ${name.trim()}! Nice name.`} /> : 'What should I call you?'}
              </div>
            </div>
            <input
              className={s.nameInput}
              value={name}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && name.trim() && next()}
              placeholder="Your first name"
              maxLength={24}
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="next"
              autoFocus
            />
          </motion.div>
        )}
        {step === 2 && (
          <motion.div key="s1" className={s.step} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}>
            <div className={s.row}>
              <Zlatko state={mood} size={110} cosmetic={cosmetic} />
              <div className={s.bubbleSide}>{name.trim() ? `${name.trim()}, how` : 'How'} much time can you give me each day?</div>
            </div>
            <div className={s.goals}>
              {DAILY_GOALS.map((g, i) => (
                <motion.button
                  key={g.xp}
                  className={`${s.goal} ${goal === g.xp ? s.goalOn : ''}`}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                  onClick={() => {
                    sfx.select();
                    setGoal(g.xp);
                    setMood(g.xp >= 60 ? 'celebrate' : 'happy');
                  }}
                >
                  <b>{g.label}</b>
                  <span>{g.note}</span>
                  <em>{g.xp} XP / day</em>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
        {step === 3 && (
          <motion.div key="s2" className={s.step} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}>
            <div className={s.trip}>
              {(['ljubljana', 'bled', 'piran', 'maribor'] as const).map((r, i) => (
                <motion.div key={r} className={s.tripCard} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.12 }}>
                  <Scene region={r} />
                  <span>{['Ljubljana', 'Bled', 'Piran', 'Maribor'][i]}</span>
                </motion.div>
              ))}
            </div>
            <div className={s.row}>
              <Zlatko state="happy" size={96} cosmetic={cosmetic} />
              <div className={s.bubbleSide}>Keep a daily streak, open chests, climb the league, and learn the Slovenian you'll really use in Maribor.</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={s.footer}>
        {step < STEPS - 1 ? (
          <Button block onClick={next} disabled={step === 1 && !name.trim()}>
            {step === 0 ? 'Nice to meet you!' : 'Continue'}
          </Button>
        ) : (
          <Button block onClick={finish}>
            {already ? 'Back to the map' : 'Start my first lesson'}
          </Button>
        )}
      </div>
    </div>
  );
}
