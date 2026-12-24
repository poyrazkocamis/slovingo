import { motion } from 'motion/react';
import { Fragment, useEffect, useMemo } from 'react';
import { useGame } from '../store/game';
import { DEMOTE, MIN_FOR_PROMOTION, PROMOTE, TIERS, canPromote, clampTier, daysLeftInWeek, hasDownZone, hasUpZone, standings, userWeekXp, weekPace, zoneFor } from '../lib/league';
import { weekId } from '../lib/date';
import { fetchBoard, pushWeekly, useAccount } from '../cloud/account';
import { TopBar } from '../components/ui/TopBar';
import { BottomNav } from '../components/ui/BottomNav';
import { Avatar } from '../components/Avatar';
import { LeagueBadge, RankMedal, ZoneDivider } from '../components/LeagueArt';
import { Zlatko } from '../characters/Zlatko';
import { navigate } from '../lib/router';
import { Button } from '../components/ui/Button';
import { InviteButton } from '../components/InviteButton';
import s from './League.module.css';

interface Props {
  onStreak?: () => void;
  onHearts?: () => void;
  onXp?: () => void;
}

/**
 * The weekly league: one shared board of real Slovingo learners (Supabase), ranked by this week's XP.
 * Guests see an invitation instead; there are no simulated rivals.
 */
export default function League({ onStreak, onHearts, onXp }: Props) {
  const userId = useAccount((a) => a.userId);
  const nickname = useAccount((a) => a.nickname);
  const tier = clampTier(useGame((g) => g.leagueTier));
  const left = daysLeftInWeek(new Date());

  let body;
  if (!userId) body = <JoinCard tier={tier} />;
  else if (!nickname) body = <NicknameCard tier={tier} />;
  else body = <Board tier={tier} me={{ id: userId, name: nickname }} />;

  return (
    <div className="screen">
      <TopBar onStreak={onStreak} onHearts={onHearts} onXp={onXp} />
      <div className={`scroll ${s.wrap}`}>
        <div className={s.badges} aria-label={`League ladder: ${TIERS.map((t) => t.name).join(', ')}`}>
          {TIERS.map((t, i) => (
            <motion.div
              key={t.id}
              className={i === tier ? s.badgeOn : s.badgeOff}
              initial={i === tier ? { scale: 0.6, y: 10 } : false}
              animate={i === tier ? { scale: 1, y: 0 } : undefined}
              transition={{ type: 'spring', stiffness: 400, damping: 14 }}
            >
              <LeagueBadge tier={i} size={i === tier ? 84 : 46} muted={i > tier} />
            </motion.div>
          ))}
        </div>
        <div className={s.head}>
          <div>
            <h1 className={s.title} data-testid="league-title">
              {TIERS[tier].name} League
            </h1>
            <p className={s.sub}>
              Weekly race · <b>{left} day{left === 1 ? '' : 's'} left</b>
            </p>
          </div>
        </div>
        {body}
        {(!userId || !nickname) && <PaceCard />}
      </div>
      <BottomNav active="league" />
    </div>
  );
}

/** The race that is always on, even in a quiet week: you against yourself, up to the same weekday last week. */
function PaceCard() {
  const xpByDay = useGame((g) => g.xpByDay);
  const now = useMemo(() => new Date(), []);
  const p = weekPace(xpByDay, now);
  if (!p) return null;
  const max = Math.max(p.now, p.total, 1);
  const gap = p.now - p.then;
  const line = p.now > p.total ? 'You’ve already beaten your whole last week!' : gap > 0 ? `${gap} XP ahead of where you were last week.` : gap === 0 ? 'Level with last week. One lesson puts you ahead.' : `${-gap} XP behind last week’s pace. You can catch that.`;
  return (
    <section className={s.pace} data-testid="league-pace">
      <h2>You against last week</h2>
      <div className={s.paceRow}>
        <span>This week</span>
        <i>
          <motion.b className={s.paceNow} initial={{ width: 0 }} animate={{ width: `${(p.now / max) * 100}%` }} transition={{ type: 'spring', stiffness: 160, damping: 20, delay: 0.2 }} />
        </i>
        <em>{p.now} XP</em>
      </div>
      <div className={s.paceRow}>
        <span>Last week</span>
        <i>
          <b className={s.paceTotal} style={{ width: `${(p.total / max) * 100}%` }} />
          <b className={s.paceThen} style={{ width: `${(p.then / max) * 100}%` }} />
        </i>
        <em>{p.total} XP</em>
      </div>
      <p>{line}</p>
    </section>
  );
}

function JoinCard({ tier }: { tier: number }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  return (
    <motion.div className={s.join} data-testid="league-guest" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}>
      <div className={s.joinArt}>
        <Zlatko state="happy" size={104} cosmetic={cosmetic} />
        <div className={s.joinRows} aria-hidden>
          {[0, 1, 2].map((i) => (
            <motion.span key={i} className={s.ghostRow} initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.15 + i * 0.08 }}>
              <RankMedal rank={(i + 1) as 1 | 2 | 3} size={22} />
              <i style={{ width: 70 - i * 12 }} />
              <b />
            </motion.span>
          ))}
        </div>
      </div>
      <h2>Sign in to join the league</h2>
      <p>Save your progress and race other Slovingo learners each week in the {TIERS[tier].name} League. Only your nickname is shown.</p>
      <Button block onClick={() => navigate('/signin')}>
        Save my progress
      </Button>
    </motion.div>
  );
}

function NicknameCard({ tier }: { tier: number }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  return (
    <motion.div className={s.join} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
      <div className={s.joinArt}>
        <Zlatko state="talking" size={96} cosmetic={cosmetic} />
      </div>
      <h2>One last step</h2>
      <p>Pick a nickname for the {TIERS[tier].name} League board. Your email is never shown.</p>
      <Button block onClick={() => navigate('/signin/nickname')}>
        Pick a nickname
      </Button>
    </motion.div>
  );
}

function Board({ tier, me }: { tier: number; me: { id: string; name: string } }) {
  const xpByDay = useGame((g) => g.xpByDay);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const cached = useAccount((a) => a.board);
  const status = useAccount((a) => a.status);
  const now = useMemo(() => new Date(), []);
  const week = weekId(now);
  const board = cached && cached.week === week ? cached.rows : null;

  useEffect(() => {
    void pushWeekly().finally(() => fetchBoard());
  }, []);

  const mine = userWeekXp(xpByDay, now);
  // you are on the board once you earn XP this week
  const rows = useMemo(() => (board ? standings(board, mine > 0 || board.some((r) => r.userId === me.id) ? { ...me, xp: mine } : null) : []), [board, mine, me]);
  const size = rows.length;
  const myRank = rows.findIndex((r) => r.isYou) + 1;
  const myZone = myRank ? zoneFor(myRank, size, tier) : '';
  const ahead = myRank > 1 ? rows[myRank - 2] : null;
  const others = rows.filter((r) => !r.isYou).length;

  if (status === 'not-ready' && !board) {
    return (
      <div className={s.join}>
        <div className={s.joinArt}>
          <Zlatko state="sleeping" size={96} cosmetic={cosmetic} />
        </div>
        <h2>The league opens soon</h2>
        <p>The board isn’t set up yet. Your XP still counts on this phone, and you’ll join as soon as it opens.</p>
      </div>
    );
  }

  if (!board) {
    return (
      <>
        <div className={s.zline}>
          <Zlatko state={status === 'offline' ? 'sleeping' : 'talking'} size={70} cosmetic={cosmetic} />
          <p>{status === 'offline' || status === 'error' ? 'You’re offline. The board shows up when you’re connected again.' : 'Fetching this week’s board…'}</p>
        </div>
        {status !== 'offline' && status !== 'error' && (
          <ol className={s.list} aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className={`${s.row} ${s.skeleton}`}>
                <span className={s.rank} />
                <span className={s.skelDot} />
                <span className={s.skelBar} style={{ width: `${55 - i * 8}%` }} />
              </li>
            ))}
          </ol>
        )}
      </>
    );
  }

  const mood = !myRank ? 'idle' : myRank === 1 && others > 0 ? 'celebrate' : myZone === 'up' ? 'celebrate' : myZone === 'down' ? 'worried' : 'idle';
  const line = !myRank
    ? 'Finish a lesson to join this week’s race.'
    : others === 0
      ? 'You’re the first one here this week. Invite a friend to race you!'
      : myRank === 1
        ? 'You’re top of the league! Zlatko is doing a happy hop.'
        : myZone === 'up'
          ? 'You’re in the promotion zone. Hold on to it!'
          : myZone === 'down' && ahead
            ? `Demotion zone! ${Math.max(1, ahead.xp - mine)} XP lifts you past ${ahead.name}.`
            : ahead
              ? `Only ${Math.max(1, ahead.xp - mine)} XP to overtake ${ahead.name}.`
              : 'Every lesson counts. Let’s climb!';
  const zones = canPromote(tier) ? (hasUpZone(size, tier) ? `Top ${PROMOTE} move up to the ${TIERS[tier + 1].name} League.` : `Promotion starts once ${MIN_FOR_PROMOTION} learners are racing this week.`) : 'You’re at the top of the ladder.';

  return (
    <>
      <div className={s.zline}>
        <Zlatko state={mood} size={70} cosmetic={cosmetic} />
        <p>{line}</p>
      </div>

      {rows.length > 0 && (
        <ol className={s.list} data-testid="league-table">
          {rows.map((r, i) => {
            const rank = i + 1;
            const zone = zoneFor(rank, size, tier);
            return (
              <Fragment key={r.id}>
                {rank === size - DEMOTE + 1 && hasDownZone(size, tier) && <ZoneDivider kind="down" />}
                <motion.li
                  className={`${s.row} ${r.isYou ? s.you : ''}`}
                  data-you={r.isYou ? '' : undefined}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(i, 12) * 0.04 }}
                >
                  <span className={`${s.rank} ${zone ? s[zone] : ''}`}>{rank <= 3 ? <RankMedal rank={rank as 1 | 2 | 3} size={34} /> : rank}</span>
                  <Avatar name={r.name} size={42} />
                  <span className={s.name}>
                    <span className={s.nameText}>{r.name}</span>
                    {r.isYou && <em>you</em>}
                  </span>
                  <span className={s.xp}>{r.xp} XP</span>
                </motion.li>
                {rank === PROMOTE && hasUpZone(size, tier) && <ZoneDivider kind="up" />}
              </Fragment>
            );
          })}
        </ol>
      )}
      <p className={s.note}>
        {zones}
        {status === 'offline' ? ' You’re offline: this is the last board Slovingo saw.' : ''}
      </p>
      <PaceCard />
      <Button block onClick={() => navigate('/')}>
        Earn XP
      </Button>
      <InviteButton />
    </>
  );
}
