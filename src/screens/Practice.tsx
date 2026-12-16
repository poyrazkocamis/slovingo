import { motion } from 'motion/react';
import { useMemo } from 'react';
import { useGame } from '../store/game';
import { dueWords, strength, weakestWords } from '../lib/srs';
import { VOCAB_BY_ID } from '../content/vocab';
import { TopBar } from '../components/ui/TopBar';
import { BottomNav } from '../components/ui/BottomNav';
import { Button } from '../components/ui/Button';
import { Zlatko } from '../characters/Zlatko';
import { CheckIcon, HeartIcon, LockIcon, PracticeIcon } from '../components/icons';
import { STORIES } from '../content/stories';
import { PODCASTS } from '../content/podcasts';
import { ControllerGlyph, HeadphonesGlyph, PhoneGlyph } from '../stories/glyphs';
import { ADVENTURES } from '../content/adventures';
import { SCENES } from '../adventure/scenes';
import { CALLS } from '../content/calls';
import { CAST } from '../characters/names';
import { HeadAvatar } from '../characters/HeadAvatar';
import { StoryCover } from '../components/StoryCover';
import { LESSON_BY_ID } from '../content/units';
import { sfx } from '../lib/sound';
import { SpeakButton } from '../lesson/exercises';
import { navigate } from '../lib/router';
import { rushPool, RUSH_MIN_WORDS } from '../lib/rush';
import { findWeakSpot, REFRESH_LEN, REFRESH_MIN_WORDS, WEAK_LEN } from '../engine/build';
import { WEAK_MIN_WORDS } from '../lib/srs';
import { TIP_BY_ID } from '../content/tips';
import { dayKey } from '../lib/date';
import { RefreshArt, WeakArt } from '../lesson/WeakSpot';
import { unlockedPatterns } from '../engine/drills';
import { PATTERNS } from '../content/patterns';
import { buildDeck, FLASH_MIN_WORDS } from '../lib/flashcards';
import { openExtras } from '../engine/progress';
import s from './Practice.module.css';

export function practiceWordIds(srs: Record<string, import('../lib/srs').SrsCard>, now = new Date()): string[] {
  const due = dueWords(srs, now);
  if (due.length >= 4) return due.slice(0, 8);
  const extra = weakestWords(srs, 8).filter((id) => !due.includes(id));
  return [...due, ...extra].slice(0, 8);
}

interface Props {
  onStreak?: () => void;
  onHearts?: () => void;
  onXp?: () => void;
}

export default function Practice({ onStreak, onHearts, onXp }: Props) {
  const srs = useGame((g) => g.srs);
  const lessons = useGame((g) => g.lessons);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const now = useMemo(() => new Date(), []);
  const due = useMemo(() => dueWords(srs, now), [srs, now]);
  const words = useMemo(
    () =>
      Object.entries(srs)
        .map(([id, card]) => ({ id, word: VOCAB_BY_ID[id], str: strength(card, now), due: new Date(card.due) <= now }))
        .filter((w) => w.word)
        .sort((a, b) => a.str - b.str),
    [srs, now],
  );
  const empty = words.length === 0;
  const rushWords = useMemo(() => rushPool(srs, VOCAB_BY_ID).length, [srs]);
  const rushBest = useGame((g) => g.rushBest);
  const learned = words.length;
  const refreshedToday = useGame((g) => !!g.refreshDone?.[dayKey(now)]);
  const weak = useMemo(() => findWeakSpot(srs, lessons, now), [srs, lessons, now]);
  const claimedChests = useGame((g) => g.claimedChests);
  const extrasOpen = useMemo(() => openExtras({ lessons, claimedChests }), [lessons, claimedChests]);
  const patterns = useMemo(() => unlockedPatterns(new Set(Object.keys(srs)), new Set(Object.keys(lessons))), [srs, lessons]);

  return (
    <div className="screen">
      <TopBar onStreak={onStreak} onHearts={onHearts} onXp={onXp} />
      <div className={`scroll ${s.wrap}`}>
        <div className={s.hero}>
          <div className={s.heroText}>
            <p className={s.kicker}>
              <PracticeIcon size={18} /> Spaced review
            </p>
            <h1 className={s.title}>{empty ? 'Nothing to review yet' : due.length ? `${due.length} word${due.length === 1 ? '' : 's'} ready` : 'All caught up!'}</h1>
            <p className={s.sub}>
              {empty
                ? 'Finish your first lesson and your words will appear here.'
                : due.length
                  ? 'These are fading from memory. A quick review locks them in.'
                  : 'Nothing is due right now. Practise your weakest words anyway?'}
            </p>
          </div>
          <Zlatko state={empty ? 'idle' : due.length ? 'talking' : 'happy'} size={108} cosmetic={cosmetic} />
        </div>

        {!empty && (
          <div className={s.cta}>
            <Button block variant="sea" onClick={() => navigate('/review')}>
              {due.length ? 'Start review' : 'Practise weak words'}
            </Button>
            <p className={s.perk}>
              <HeartIcon size={18} /> No hearts lost in practice, and you earn one back.
            </p>
          </div>
        )}
        {empty && (
          <div className={s.cta}>
            <Button block onClick={() => navigate('/')}>
              Go to the map
            </Button>
          </div>
        )}

        {!empty && (
          <>
            <h2 className={s.section}>Every day</h2>
            <div className={s.stories}>
              <ExtraRow
                href="/cards"
                unlocked={learned >= FLASH_MIN_WORDS}
                done={false}
                art={<CardsArt />}
                title="Flash cards"
                blurb={`${buildDeck(srs, now).length} cards · ${due.length ? 'due words first' : 'flip, then say if you knew it'}`}
                lockedText={`Learn ${FLASH_MIN_WORDS} words to unlock (${Math.min(learned, FLASH_MIN_WORDS)}/${FLASH_MIN_WORDS})`}
                action="Flip"
              />
              <ExtraRow
                href="/refresh"
                unlocked={learned >= REFRESH_MIN_WORDS}
                done={refreshedToday}
                art={<RefreshArt day={now.getDate()} />}
                title="Daily refresh"
                blurb={refreshedToday ? 'Done for today. A fresh set comes tomorrow.' : `${REFRESH_LEN} exercises on what you know, plus a bonus chest.`}
                lockedText={`Learn ${REFRESH_MIN_WORDS} words to unlock (${Math.min(learned, REFRESH_MIN_WORDS)}/${REFRESH_MIN_WORDS})`}
                action="Start"
              />
              <ExtraRow
                href="/weak"
                unlocked={!!weak}
                done={false}
                art={<WeakArt />}
                title="Weak spot"
                blurb={weak ? `${TIP_BY_ID[weak.tipId]?.title ?? ''} · ${WEAK_LEN} exercises` : ''}
                lockedText={`Learn ${WEAK_MIN_WORDS} words of one grammar tip to unlock`}
                action="Fix it"
              />
              <ExtraRow
                href="/build"
                unlocked={patterns.length > 0}
                done={false}
                art={<BuilderArt />}
                title="Sentence builder"
                blurb={`${patterns.length} pattern${patterns.length === 1 ? '' : 's'} · make your own sentences with words you know`}
                lockedText={`Finish “${LESSON_BY_ID[PATTERNS[0].after]?.title}” to unlock`}
                action="Build"
              />
            </div>

            <h2 className={s.section}>Games</h2>
            <ExtraRow
              href="/rush"
              unlocked={rushWords >= RUSH_MIN_WORDS}
              done={false}
              art={<RushArt />}
              title="Word rush"
              blurb={rushBest && rushBest.matches > 0 ? `Best: ${rushBest.rounds} round${rushBest.rounds === 1 ? '' : 's'} · ${rushBest.matches} matches` : 'Match pairs against the clock. 3 rounds.'}
              lockedText={`Learn ${RUSH_MIN_WORDS} words to unlock (${rushWords}/${RUSH_MIN_WORDS})`}
              action="Play"
            />
          </>
        )}

        <h2 className={s.section}>Stories with the locals</h2>
        <div className={s.stories}>
          {STORIES.map((st) => (
            <ExtraRow
              key={st.id}
              href={`/story/${st.id}/practice`}
              unlocked={extrasOpen.has(st.id)}
              done={!!lessons[st.id]}
              art={<StoryCover storyId={st.id} />}
              title={st.title}
              blurb={st.blurb}
              lockedText={`Unlocks after all rounds of “${LESSON_BY_ID[st.after]?.title}”`}
              action="Read"
            />
          ))}
        </div>

        <h2 className={s.section}>Adventures</h2>
        <div className={s.stories}>
          {ADVENTURES.map((a) => (
            <ExtraRow
              key={a.id}
              href={`/adventure/${a.id}/practice`}
              unlocked={extrasOpen.has(a.id)}
              done={!!lessons[a.id]}
              art={
                <span className={s.callArt}>
                  <HeadAvatar who={SCENES[a.backdrop]?.cast[0]?.who ?? 'gregor'} mood="happy" size={74} />
                  <span className={`${s.callBadge} ${s.advBadge}`}>
                    <ControllerGlyph size={20} />
                  </span>
                </span>
              }
              title={a.title}
              blurb={a.blurb}
              lockedText={`Unlocks after all rounds of “${LESSON_BY_ID[a.after]?.title}”`}
              action="Play"
            />
          ))}
        </div>

        <h2 className={s.section}>Phone calls</h2>
        <div className={s.stories}>
          {CALLS.map((c) => (
            <ExtraRow
              key={c.id}
              href={`/call/${c.id}/practice`}
              unlocked={extrasOpen.has(c.id)}
              done={!!lessons[c.id]}
              art={
                <span className={s.callArt}>
                  <HeadAvatar who={c.cast} mood="happy" size={74} />
                  <span className={s.callBadge}>
                    <PhoneGlyph size={18} />
                  </span>
                </span>
              }
              title={c.title}
              blurb={`${CAST[c.cast].name}: ${c.blurb}`}
              lockedText={`${CAST[c.cast].name} rings after “${LESSON_BY_ID[c.after]?.title}”`}
              action="Call"
            />
          ))}
        </div>

        <h2 className={s.section}>Podcast</h2>
        <div className={s.stories}>
          {PODCASTS.map((p) => (
            <ExtraRow
              key={p.id}
              href={`/podcast/${p.id}/practice`}
              unlocked={extrasOpen.has(p.id)}
              done={!!lessons[p.id]}
              art={
                <span className={s.podArt}>
                  <HeadphonesGlyph size={34} />
                  <span>{p.episode}</span>
                </span>
              }
              title={p.title}
              blurb={p.blurb}
              lockedText={`Unlocks after all rounds of “${LESSON_BY_ID[p.after]?.title}”`}
              action="Listen"
            />
          ))}
        </div>

        {!empty && (
          <>
            <h2 className={s.section}>
              Your words <span>{words.length}</span>
            </h2>
            <div className={s.list}>
              {words.map((w, i) => (
                <motion.div key={w.id} className={s.row} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
                  <SpeakButton text={w.word.sl} />
                  <div className={s.rowText}>
                    <b>{w.word.sl}</b>
                    <span>{w.word.en}</span>
                  </div>
                  <Strength value={w.str} due={w.due} />
                </motion.div>
              ))}
            </div>
          </>
        )}
      </div>
      <BottomNav active="practice" />
    </div>
  );
}

function ExtraRow({ href, unlocked, done, art, title, blurb, lockedText, action }: { href: string; unlocked: boolean; done: boolean; art: React.ReactNode; title: string; blurb: string; lockedText: string; action: string }) {
  return (
    <button
      className={`${s.story} ${unlocked ? '' : s.storyLocked}`}
      onClick={() => {
        sfx.tap();
        if (unlocked) navigate(href);
      }}
    >
      <span className={s.storyArt}>{art}</span>
      <span className={s.storyText}>
        <b>{title}</b>
        <span>{unlocked ? blurb : lockedText}</span>
      </span>
      {done ? <CheckIcon size={26} color="var(--alpine)" /> : !unlocked ? <LockIcon size={26} /> : <span className={s.go}>{action}</span>}
    </button>
  );
}

/** Sentence builder card art: two chunky word tiles and a gold slot tile dropping into place. */
function BuilderArt() {
  return (
    <svg width="74" height="74" viewBox="0 0 74 74" aria-hidden>
      <rect x="6" y="40" width="28" height="20" rx="7" fill="var(--soca-shadow)" />
      <rect x="6" y="36" width="28" height="20" rx="7" fill="var(--soca)" />
      <rect x="12" y="44" width="16" height="4" rx="2" fill="#fff" />
      <rect x="38" y="40" width="30" height="20" rx="7" fill="var(--line)" />
      <rect x="40" y="42" width="26" height="16" rx="5" fill="none" stroke="var(--gold-shadow, #c99a1b)" strokeWidth="2.5" strokeDasharray="4 3" />
      <g transform="rotate(-8 53 24)">
        <rect x="38" y="16" width="30" height="20" rx="7" fill="var(--gold-shadow, #c99a1b)" />
        <rect x="38" y="12" width="30" height="20" rx="7" fill="var(--gold)" />
        <rect x="45" y="20" width="16" height="4" rx="2" fill="#fff" />
      </g>
      <path d="M53 37 L53 41" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Flash cards art: a gold card tilted behind a white one with a big "Č", two tones per colour. */
function CardsArt() {
  return (
    <svg width="74" height="74" viewBox="0 0 74 74" aria-hidden>
      <g transform="rotate(12 46 36)">
        <rect x="30" y="12" width="32" height="44" rx="8" fill="var(--gold-shadow)" />
        <rect x="30" y="10" width="32" height="42" rx="8" fill="var(--gold)" />
        <rect x="37" y="28" width="18" height="5" rx="2.5" fill="var(--gold-light)" />
      </g>
      <g transform="rotate(-8 30 40)">
        <rect x="12" y="20" width="34" height="46" rx="8" fill="var(--soca-shadow)" />
        <rect x="12" y="17" width="34" height="45" rx="8" fill="#fff" stroke="var(--soca)" strokeWidth="3" />
        <text x="29" y="48" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="24" fill="var(--soca-deep)">Č</text>
      </g>
    </svg>
  );
}

/** Word rush card art: a countdown ring with a stopwatch crown, two tones per colour. */
function RushArt() {
  return (
    <svg width="74" height="74" viewBox="0 0 74 74" aria-hidden>
      <rect x="32" y="8" width="10" height="9" rx="3" fill="var(--soca-shadow)" />
      <rect x="28" y="5" width="18" height="7" rx="3.5" fill="var(--soca)" />
      <circle cx="37" cy="42" r="24" fill="#fff" stroke="var(--soca-light)" strokeWidth="8" />
      <path d="M37 18 A24 24 0 1 1 15.2 31.9" fill="none" stroke="var(--soca)" strokeWidth="8" strokeLinecap="round" />
      <path d="M37 42 L37 29" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
      <path d="M37 42 L45 47" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="37" cy="42" r="4" fill="var(--gold)" />
    </svg>
  );
}

/** Four chunky bars: memory strength from FSRS retrievability. */
function Strength({ value, due }: { value: number; due: boolean }) {
  const bars = Math.max(1, Math.round(value * 4));
  const color = due ? 'var(--ember)' : bars >= 3 ? 'var(--alpine)' : 'var(--gold)';
  return (
    <div className={s.strength} aria-label={`Memory strength ${bars} of 4`}>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} style={{ height: 8 + i * 5, background: i < bars ? color : 'var(--line)' }} />
      ))}
    </div>
  );
}
