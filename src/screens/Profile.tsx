import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useGame } from '../store/game';
import { levelFor } from '../lib/xp';
import { COSMETICS } from '../lib/rewards';
import { notifySupport, requestNotifications } from '../lib/reminders';
import { sfx } from '../lib/sound';
import { navigate } from '../lib/router';
import { TopBar } from '../components/ui/TopBar';
import { BottomNav } from '../components/ui/BottomNav';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Button } from '../components/ui/Button';
import { ChestModal } from '../components/ChestModal';
import { Zlatko } from '../characters/Zlatko';
import { MASCOT_NAME } from '../characters/names';
import { BellIcon, BookIcon, ChestIcon, FlameIcon, LockIcon, SpeakerIcon, StarIcon, TargetIcon, XpIcon } from '../components/icons';
import { ACHIEVEMENTS } from '../lib/achievements';
import { AchievementRow } from '../components/Achievements';
import { Medallion, monthIndex, monthName } from '../components/Medallion';
import { deleteAccount, signOut, useAccount } from '../cloud/account';
import { SaveCard } from '../components/SaveInvite';
import { BubbleIcon, CloudIcon, FlagIcon, IdeaIcon, TeamIcon } from '../components/icons';
import { CONTRIBUTING_URL, openFeedback } from '../lib/feedback';
import { LESSON_BY_ID } from '../content/units';
import { lessonFull } from '../engine/progress';
import { canRecognize, setSpeakingOn, speakOk } from '../lib/listen';
import s from './Profile.module.css';

interface Props {
  onStreak?: () => void;
  onHearts?: () => void;
  onXp?: () => void;
  onGoal?: () => void;
}

export default function Profile({ onStreak, onHearts, onXp, onGoal }: Props) {
  const g = useGame();
  const lvl = levelFor(g.xpTotal);
  const [preview, setPreview] = useState(g.cosmeticEquipped);
  const [confirmReset, setConfirmReset] = useState(false);
  const [speakOn, setSpeakOn] = useState(() => speakOk());
  const [notifyMsg, setNotifyMsg] = useState<string | null>(null);
  const [chest, setChest] = useState<string | null>(null);
  // lessons only (not stories, radio, calls or adventures), played through all their rounds
  const lessonsDone = Object.entries(g.lessons).filter(([id, r]) => !r.skipped && !!LESSON_BY_ID[id] && lessonFull(r, LESSON_BY_ID[id])).length;
  const words = Object.keys(g.srs).length;

  const toggleNotify = async () => {
    if (g.notifications) {
      g.setNotifications(false);
      setNotifyMsg(null);
      return;
    }
    const sup = notifySupport();
    if (sup === 'unsupported') {
      setNotifyMsg(`This browser can't show notifications. On iPhone they work once Slovingo is added to the Home Screen from an https:// address. Until then ${MASCOT_NAME} reminds you inside the app.`);
      return;
    }
    const res = await requestNotifications();
    if (res === 'granted') {
      g.setNotifications(true);
      setNotifyMsg(`Done! ${MASCOT_NAME} will nudge you in the evening if you haven't practised.`);
    } else setNotifyMsg('Notifications are blocked in your browser settings. In-app reminders still work.');
  };

  return (
    <div className="screen">
      <TopBar onStreak={onStreak} onHearts={onHearts} onXp={onXp} />
      <div className={`scroll ${s.wrap}`}>
        <div className={s.hero}>
          <div className={s.stage}>
            <motion.div key={preview} initial={{ scale: 0.9, y: 6 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }}>
              <Zlatko state={preview !== g.cosmeticEquipped ? 'happy' : 'idle'} size={150} cosmetic={preview} />
            </motion.div>
            <div className={s.podium} />
          </div>
          <div className={s.who}>
            <h1>{g.name || 'Hi there!'}</h1>
            <p>Bound for Maribor</p>
            <div className={s.level}>
              <span className={s.lvlBadge}>Lv {lvl.level}</span>
              <ProgressBar value={lvl.into / lvl.needed} color="gold" height={12} />
              <span className={s.lvlNum}>
                {lvl.into}/{lvl.needed}
              </span>
            </div>
          </div>
        </div>

        <div className={s.stats}>
          <Stat icon={<FlameIcon size={28} />} value={g.streak.count} label="Day streak" />
          <Stat icon={<XpIcon size={28} />} value={g.xpTotal} label="Total XP" />
          <Stat icon={<BookIcon size={28} />} value={words} label="Words learned" />
          <Stat icon={<StarIcon size={28} />} value={lessonsDone} label="Lessons done" />
        </div>

        <AccountSection />

        <div className={s.sectionHead}>
          <h2 className={s.section}>Achievements</h2>
        </div>
        <div className={s.achievements}>
          {ACHIEVEMENTS.map((a) => (
            <AchievementRow key={a.id} id={a.id} source={g} />
          ))}
        </div>

        <div className={s.sectionHead}>
          <h2 className={s.section}>Medallions</h2>
          <button className={s.more} onClick={() => (sfx.tap(), navigate('/quests'))}>
            See all
          </button>
        </div>
        <button className={s.medals} onClick={() => (sfx.tap(), navigate('/quests'))} data-testid="profile-medals">
          {(g.badges ?? []).length ? (
            <span className={s.medalRow}>
              {[...(g.badges ?? [])].reverse().slice(0, 4).map((b) => (
                <span key={b.id} className={s.medalItem}>
                  <Medallion month={monthIndex(b.id.slice(6))} size={58} />
                  <em>{monthName(b.id.slice(6)).slice(0, 3)} ’{b.id.slice(8, 10)}</em>
                </span>
              ))}
            </span>
          ) : (
            <span className={s.medalEmpty}>
              <Medallion month={new Date().getMonth()} size={58} muted />
              <span>
                <b>No medallions yet</b>
                <em>Complete 20 quests in a month to earn its medallion.</em>
              </span>
            </span>
          )}
        </button>

        {g.chests.length > 0 && (
          <button className={s.chestRow} onClick={() => setChest(g.chests[0].id)}>
            <ChestIcon size={36} />
            <span>
              <b>
                {g.chests.length} unopened chest{g.chests.length === 1 ? '' : 's'}
              </b>
              <em>Tap to open</em>
            </span>
          </button>
        )}

        <h2 className={s.section}>{MASCOT_NAME}'s wardrobe</h2>
        <div className={s.wardrobe}>
          {COSMETICS.map((c) => {
            const owned = g.cosmeticsOwned.includes(c.id);
            const on = g.cosmeticEquipped === c.id;
            return (
              <button
                key={c.id}
                className={`${s.item} ${on ? s.itemOn : ''} ${owned ? '' : s.itemLocked}`}
                onClick={() => {
                  sfx.select();
                  if (owned) {
                    g.equip(c.id);
                    setPreview(c.id);
                  } else setPreview(g.cosmeticEquipped);
                }}
              >
                <Swatch id={c.id} locked={!owned} />
                <b>{c.name}</b>
                <span>{on ? 'Wearing' : owned ? 'Tap to wear' : 'Find in chests'}</span>
              </button>
            );
          })}
        </div>

        <h2 className={s.section}>Settings</h2>
        <div className={s.settings}>
          <Row icon={<SpeakerIcon size={24} color="var(--sea)" off={g.muted} />} label="Sound effects" on={!g.muted} onToggle={() => g.toggleMute()} />
          <Row icon={<BellIcon size={24} />} label="Daily reminder" on={g.notifications} onToggle={toggleNotify} />
          {canRecognize() && <Row icon={<MicGlyph />} label="Speaking exercises" on={speakOn} onToggle={() => (setSpeakingOn(!speakOn), setSpeakOn(!speakOn))} />}
          {notifyMsg && <p className={s.note}>{notifyMsg}</p>}
          <button className={s.rowBtn} onClick={onGoal}>
            <TargetIcon size={24} />
            <span>Daily goal</span>
            <em>{g.dailyGoal} XP</em>
          </button>
          <button className={s.rowBtn} onClick={() => navigate('/welcome')}>
            <Zlatko state="idle" size={28} cosmetic={g.cosmeticEquipped} />
            <span>{g.name ? 'Your name' : 'Tell Zlatko your name'}</span>
            <em>{g.name || 'Not set'}</em>
          </button>
        </div>

        <h2 className={s.section}>Help make Slovingo</h2>
        <p className={s.helpNote}>Slovingo is a community project. Spotted a mistake or have an idea? Tell us (opens GitHub).</p>
        <div className={s.settings}>
          <button className={s.rowBtn} onClick={() => (sfx.tap(), openFeedback('bug'))}>
            <FlagIcon size={24} color="var(--poppy)" />
            <span>Report a bug</span>
          </button>
          <button className={s.rowBtn} onClick={() => (sfx.tap(), openFeedback('idea'))}>
            <IdeaIcon size={24} color="var(--gold-shadow)" />
            <span>Suggest something</span>
          </button>
          <button className={s.rowBtn} onClick={() => (sfx.tap(), openFeedback('slovenian'))}>
            <BubbleIcon size={24} color="var(--soca)" />
            <span>Fix my Slovenian</span>
          </button>
          <button className={s.rowBtn} onClick={() => (sfx.tap(), window.open(CONTRIBUTING_URL, '_blank', 'noopener'))}>
            <TeamIcon size={24} color="var(--sea)" />
            <span>Join the team</span>
            <em>Art, voices, code</em>
          </button>
        </div>

        <div className={s.danger}>
          {!confirmReset ? (
            <Button block variant="ghost" onClick={() => setConfirmReset(true)}>
              Reset progress
            </Button>
          ) : (
            <div className={s.confirm}>
              <p>Erase all XP, streaks, words and items? This can't be undone.</p>
              <div className={s.confirmBtns}>
                <Button size="md" variant="white" onClick={() => setConfirmReset(false)}>
                  Keep it
                </Button>
                <Button
                  size="md"
                  variant="danger"
                  onClick={() => {
                    g.resetAll();
                    navigate('/welcome');
                  }}
                >
                  Erase
                </Button>
              </div>
            </div>
          )}
        </div>
        <p className={s.version}>Slovingo 0.1 · made for an Erasmus semester in Maribor</p>
      </div>
      <BottomNav active="profile" />
      <AnimatePresence>{chest && <ChestModal chestId={chest} onClose={() => setChest(null)} />}</AnimatePresence>
    </div>
  );
}

/** Guest: the "Save your progress" card. Signed in: nickname, sync state, sign out, delete account. */
function AccountSection() {
  const userId = useAccount((a) => a.userId);
  const nickname = useAccount((a) => a.nickname);
  const status = useAccount((a) => a.status);
  const dirty = useAccount((a) => a.meta.dirty);
  const [ask, setAsk] = useState<null | 'out' | 'unsynced' | 'delete'>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (!userId) return <SaveCard />;

  const sync =
    status === 'syncing' ? 'Saving…' : status === 'offline' ? (dirty ? 'Will sync when online' : 'Offline') : status === 'not-ready' ? 'Cloud not set up yet' : status === 'error' ? 'Sync problem, retrying' : dirty ? 'Saving soon' : 'All saved';
  const out = async (force: boolean) => {
    setBusy(true);
    const r = await signOut(force);
    setBusy(false);
    if (r === 'unsynced') setAsk('unsynced');
    else navigate('/');
  };
  const del = async () => {
    setBusy(true);
    const r = await deleteAccount();
    setBusy(false);
    setAsk(null);
    setMsg(r === 'ok' ? 'Your account is deleted. Your progress stays on this phone.' : r === 'offline' ? 'You’re offline. Connect and try again.' : 'Couldn’t delete the account. Try again later.');
  };

  return (
    <>
      <h2 className={s.section}>Account</h2>
      <div className={s.settings} data-testid="profile-account">
        <button className={s.rowBtn} onClick={() => (sfx.tap(), navigate('/signin/nickname'))}>
          <CloudIcon size={26} />
          <span>{nickname ? 'League nickname' : 'Pick a nickname'}</span>
          <em data-testid="profile-nickname">{nickname ?? 'Not set'}</em>
        </button>
        <div className={s.rowBtn} role="status">
          <span className={`${s.syncDot} ${status === 'idle' && !dirty ? s.syncOk : status === 'syncing' || dirty ? s.syncBusy : s.syncOff}`} aria-hidden />
          <span>Cloud save</span>
          <em>{sync}</em>
        </div>
        {msg && <p className={s.note}>{msg}</p>}
      </div>
      {ask === null && (
        <div className={s.accountBtns}>
          <Button size="md" variant="white" block onClick={() => setAsk('out')}>
            Sign out
          </Button>
          <button className={s.deleteLink} onClick={() => (sfx.tap(), setAsk('delete'))}>
            Delete my account
          </button>
        </div>
      )}
      {ask && (
        <div className={s.confirm}>
          <p>
            {ask === 'out'
              ? 'Sign out? Your progress stays safe in your account, and this phone starts fresh.'
              : ask === 'unsynced'
                ? 'Some progress hasn’t reached the cloud yet (you seem to be offline). Sign out anyway and lose it on this phone?'
                : 'Delete your account? This removes your nickname, league scores and cloud save for good. Your progress on this phone stays.'}
          </p>
          <div className={s.confirmBtns}>
            <Button size="md" variant="white" onClick={() => setAsk(null)} disabled={busy}>
              Cancel
            </Button>
            <Button size="md" variant={ask === 'out' ? 'primary' : 'danger'} disabled={busy} onClick={() => void (ask === 'delete' ? del() : out(ask === 'unsynced'))} data-testid="profile-confirm">
              {busy ? '…' : ask === 'delete' ? 'Delete' : 'Sign out'}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className={s.stat}>
      {icon}
      <div>
        <b>{value}</b>
        <span>{label}</span>
      </div>
    </div>
  );
}

function Row({ icon, label, on, onToggle }: { icon: React.ReactNode; label: string; on: boolean; onToggle: () => void }) {
  return (
    <button
      className={s.rowBtn}
      role="switch"
      aria-checked={on}
      onClick={() => {
        sfx.tap();
        onToggle();
      }}
    >
      {icon}
      <span>{label}</span>
      <span className={`${s.toggle} ${on ? s.toggleOn : ''}`}>
        <motion.span className={s.knob} animate={{ x: on ? 20 : 0 }} transition={{ type: 'spring', stiffness: 600, damping: 30 }} />
      </span>
    </button>
  );
}

/** Zlatko modelling the item; greyed out until it's found in a chest. */
function Swatch({ id, locked }: { id: string; locked: boolean }) {
  return (
    <span className={s.swatch}>
      <span style={{ filter: locked ? 'grayscale(1) opacity(0.45)' : undefined, display: 'block' }}>
        <Zlatko state="idle" size={62} cosmetic={id} />
      </span>
      {locked && (
        <span className={s.lock}>
          <LockIcon size={20} />
        </span>
      )}
    </span>
  );
}

/** Microphone glyph for the speaking switch (same line weight as the other settings glyphs). */
function MicGlyph() {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
      <rect x="8.2" y="2.5" width="7.6" height="12.5" rx="3.8" fill="var(--soca)" />
      <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3" stroke="var(--soca-shadow)" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}
