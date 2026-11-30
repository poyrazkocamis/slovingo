import { motion } from 'motion/react';
import { UNITS } from '../content/units';
import { SENTENCE_BY_ID } from '../content/sentences';
import { TIP_BY_ID } from '../content/tips';
import { lessonSentences } from '../engine/build';
import { REGION_NAMES } from '../components/Scenes';
import { TipView } from '../components/TipView';
import { ArrowLeftIcon } from '../components/icons';
import { HintText, SpeakButton } from '../lesson/exercises';
import { CastMember } from '../characters/Cast';
import { Zlatko } from '../characters/Zlatko';
import { useGame } from '../store/game';
import { sfx } from '../lib/sound';
import type { Tip, Unit } from '../content/types';
import { unitPalette } from '../content/unitColors';
import s from './Guidebook.module.css';


/** All guidebook sections of a unit: lesson tips first (in lesson order), then the unit's extra pages. */
export function unitTips(unit: Unit): Tip[] {
  const ids = [...unit.lessons.map((l) => l.tip).filter((t): t is string => !!t), ...(unit.guide ?? [])];
  return Array.from(new Set(ids))
    .map((id) => TIP_BY_ID[id])
    .filter(Boolean);
}

/** Key phrases: up to two sentences per lesson, in the order they're taught (Duolingo's guidebook shows ~8). */
export function keyPhrases(unit: Unit) {
  return unit.lessons
    .filter((l) => !l.review)
    .flatMap((l) => lessonSentences(l).slice(0, 2).map((id) => ({ s: SENTENCE_BY_ID[id], cast: l.cast })))
    .filter((p) => p.s)
    .slice(0, 10);
}

export default function Guidebook({ unitId, onBack }: { unitId: string; onBack: () => void }) {
  const unit = UNITS.find((u) => u.id === unitId) ?? UNITS[0];
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const { base, shadow, ink } = unitPalette(unit.color);
  const tips = unitTips(unit);
  const grammar = tips.filter((t) => t.kind !== 'info');
  const info = tips.filter((t) => t.kind === 'info');
  const phrases = keyPhrases(unit);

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
        <p className={s.topTitle}>Unit {unit.index} guidebook</p>
        <span className={s.back} aria-hidden />
      </div>
      <div className={`scroll ${s.scroll}`}>
        <div className={s.hero} style={{ background: base, color: ink, boxShadow: `0 5px 0 ${shadow}` }}>
          <div className={s.heroText}>
            <p className={s.kicker}>
              Unit {unit.index} · {REGION_NAMES[unit.region]}
            </p>
            <h1 className={s.title}>{unit.title}</h1>
            <p className={s.desc}>Grammar tips and key phrases for this unit.</p>
          </div>
          <div className={s.heroArt}>
            <Zlatko state="talking" size={96} cosmetic={cosmetic} />
          </div>
        </div>

        {phrases.length > 0 && (
          <>
            <h2 className={s.section}>Key phrases</h2>
            <div className={s.phrases}>
              {phrases.map(({ s: p, cast }, i) => (
                <motion.div key={p.id} className={s.phrase} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }}>
                  <div className={s.avatar}>{cast ? <CastMember who={cast} size={88} /> : <Zlatko size={92} cosmetic={cosmetic} />}</div>
                  <div className={s.bubble}>
                    <div className={s.bubbleTop}>
                      <SpeakButton text={p.sl} />
                      <span className={s.sl}>
                        <HintText text={p.sl} />
                      </span>
                    </div>
                    <span className={s.en}>{p.en}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </>
        )}

        {grammar.length > 0 && <h2 className={s.section}>Tips</h2>}
        <div className={s.tips}>
          {grammar.map((t) => (
            <div key={t.id} className={s.card}>
              <TipView tip={t} />
            </div>
          ))}
        </div>

        {info.length > 0 && <h2 className={s.section}>Good to know</h2>}
        <div className={s.tips}>
          {info.map((t) => (
            <div key={t.id} className={`${s.card} ${s.infoCard}`}>
              <TipView tip={t} />
            </div>
          ))}
        </div>
        <div style={{ height: 32 }} />
      </div>
    </div>
  );
}
