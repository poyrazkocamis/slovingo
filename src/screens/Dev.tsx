import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ProgressBar } from '../components/ui/ProgressBar';
import { TopBar } from '../components/ui/TopBar';
import * as I from '../components/icons';
import { Zlatko, type ZlatkoState } from '../characters/Zlatko';
import { MASCOT_NAME, CAST, type CastId } from '../characters/names';
import { CastMember } from '../characters/Cast';
import { HeadAvatar } from '../characters/HeadAvatar';
import { StoryCover } from '../components/StoryCover';
import { MOODS, STORIES } from '../content/stories';
import { COSMETICS } from '../lib/rewards';
import { Scene } from '../components/Scenes';
import { ChestModal } from '../components/ChestModal';
import { useGame } from '../store/game';
import { Medallion, MONTH_MEDALS } from '../components/Medallion';
import type { ChestTier } from '../lib/rewards';
import { AnimatePresence } from 'motion/react';
import s from './Dev.module.css';

const STATES: ZlatkoState[] = ['idle', 'happy', 'sad', 'celebrate', 'worried', 'sleeping', 'talking'];

/** Hidden debug page: #/dev: every component, icon, character and state. */
export default function Dev() {
  const [p, setP] = useState(0.35);
  const [chest, setChest] = useState<string | null>(null);
  const grantChest = useGame((g) => g.grantChest);
  const previewChest = (tier: ChestTier) => {
    const id = `dev-${tier}-${Date.now()}`;
    grantChest(id, 'Dev preview', tier);
    setChest(id);
  };
  return (
    <div className="screen">
      <TopBar />
      <div className={`scroll ${s.wrap}`}>
        <h1 className={s.h1}>Characters</h1>
        <section className={s.section} id="zlatko">
          <h2 className={s.h2}>{MASCOT_NAME}: states</h2>
          <div className={s.stage}>
            {STATES.map((st, i) => (
              <div key={st} className={s.cell}>
                <Zlatko state={st} size={140} cosmetic={COSMETICS[i % COSMETICS.length].id} />
                {st}
              </div>
            ))}
          </div>
        </section>

        <section className={s.section} id="cast">
          <h2 className={s.h2}>Cast: idle / talking / happy / sad</h2>
          {(Object.keys(CAST) as CastId[]).map((id) => (
            <div key={id} className={s.stage} style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              {(['idle', 'talking', 'happy', 'sad'] as const).map((st) => (
                <div key={st} className={s.cell}>
                  <CastMember who={id} state={st} size={72} />
                  {CAST[id].name.split(' ').pop()} · {st}
                </div>
              ))}
            </div>
          ))}
        </section>

        <section className={s.section} id="heads">
          <h2 className={s.h2}>Story heads: neutral / happy / sad / talking</h2>
          {(Object.keys(CAST) as CastId[]).map((id) => (
            <div key={id} className={s.row} style={{ justifyContent: 'space-between' }}>
              {MOODS.map((m) => (
                <HeadAvatar key={m} who={id} mood={m} size={64} />
              ))}
            </div>
          ))}
        </section>

        <section className={s.section} id="covers">
          <h2 className={s.h2}>Story covers</h2>
          <div className={s.stage} style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            {STORIES.map((st) => (
              <div key={st.id} className={s.cell}>
                <StoryCover storyId={st.id} size={92} />
                <span style={{ fontSize: 11, textAlign: 'center', lineHeight: 1.2 }}>{st.title}</span>
              </div>
            ))}
          </div>
        </section>

        <section className={s.section} id="chests">
          <h2 className={s.h2}>Chests</h2>
          <div className={s.row}>
            <Button size="md" variant="gold" onClick={() => previewChest('wood')}>Wood chest</Button>
            <Button size="md" variant="gold" onClick={() => previewChest('silver')}>Silver chest</Button>
            <Button size="md" variant="gold" onClick={() => previewChest('gold')}>Gold chest</Button>
          </div>
        </section>

        <section className={s.section} id="medallions">
          <h2 className={s.h2}>Monthly medallions</h2>
          <div className={s.row} style={{ flexWrap: 'wrap', gap: 10 }}>
            {MONTH_MEDALS.map((m, i) => (
              <div key={m.name} style={{ textAlign: 'center', width: 104, font: '700 12px var(--font)' }}>
                <Medallion month={i} size={100} />
                {m.name}
              </div>
            ))}
            <Medallion month={5} size={60} muted />
          </div>
        </section>

        <section className={s.section} id="scenes">
          <h2 className={s.h2}>Map scenes</h2>
          {(['ljubljana', 'bled', 'piran', 'maribor'] as const).map((r) => (
            <div key={r} style={{ borderRadius: 16, overflow: 'hidden', marginBottom: 8 }}>
              <Scene region={r} />
            </div>
          ))}
        </section>

        <h1 className={s.h1}>Design system</h1>

        <section className={s.section}>
          <h2 className={s.h2}>Buttons</h2>
          <Button block onClick={() => setP((x) => (x >= 1 ? 0.1 : x + 0.2))}>Continue</Button>
          <Button block variant="success">Check</Button>
          <Button block variant="danger">Got it</Button>
          <Button block variant="gold" icon={<I.ChestIcon size={22} />}>Open chest</Button>
          <Button block variant="white">Skip</Button>
          <div className={s.row}>
            <Button size="md" variant="sea">Practice</Button>
            <Button size="md" disabled>Locked</Button>
            <Button size="sm" variant="ghost">Later</Button>
          </div>
        </section>

        <section className={s.section}>
          <h2 className={s.h2}>Progress</h2>
          <ProgressBar value={p} />
          <ProgressBar value={p} color="gold" height={12} />
          <ProgressBar value={p} color="soca" height={20} />
        </section>

        <section className={s.section}>
          <h2 className={s.h2}>Cards</h2>
          <Card>White card, the default surface.</Card>
          <div className={s.row}>
            <Card tone="soca" pressable style={{ flex: 1 }}>Soča</Card>
            <Card tone="gold" pressable style={{ flex: 1 }}>Gold</Card>
            <Card tone="alpine" pressable style={{ flex: 1 }}>Alpine</Card>
          </div>
        </section>

        <section className={s.section}>
          <h2 className={s.h2}>Icons</h2>
          <div className={s.icons}>
            {[I.FlameIcon, I.HeartIcon, I.XpIcon, I.GemIcon, I.MapIcon, I.PracticeIcon, I.ShieldIcon, I.ProfileIcon, I.ChestIcon, I.SnowflakeIcon, I.LockIcon, I.StarIcon, I.BellIcon, I.BookIcon, I.TargetIcon].map((Ic, i) => (
              <div key={i} className={s.icon}>
                <Ic size={40} />
              </div>
            ))}
            {[I.FlameIcon, I.HeartIcon, I.StarIcon, I.ShieldIcon].map((Ic, i) => (
              <div key={'m' + i} className={s.icon}>
                <Ic size={40} muted />
              </div>
            ))}
            <div className={s.icon} style={{ color: 'var(--sea)' }}>
              <I.SpeakerIcon size={36} />
            </div>
            <div className={s.icon} style={{ color: 'var(--ink-soft)' }}>
              <I.CloseIcon size={30} />
            </div>
            <div className={s.icon} style={{ color: 'var(--alpine)' }}>
              <I.CheckIcon size={34} />
            </div>
          </div>
        </section>

        <section className={s.section}>
          <h2 className={s.h2}>Palette</h2>
          <div className={s.swatches}>
            {['soca', 'alpine', 'gold', 'poppy', 'sea', 'ember', 'ink'].map((c) => (
              <div key={c} className={s.swatch}>
                <span style={{ background: `var(--${c})` }} />
                <span style={{ background: `var(--${c === 'ink' ? 'ink-soft' : c + '-shadow'})` }} />
                <span style={{ background: `var(--${c === 'ink' ? 'line' : c + '-light'})` }} />
                <em>{c}</em>
              </div>
            ))}
          </div>
        </section>
      </div>
      <AnimatePresence>{chest && <ChestModal chestId={chest} onClose={() => setChest(null)} />}</AnimatePresence>
    </div>
  );
}
