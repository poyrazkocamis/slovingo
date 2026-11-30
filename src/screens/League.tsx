import { motion } from 'motion/react';
import { Fragment, useMemo } from 'react';
import { useGame } from '../store/game';
import { DEMOTE, PROMOTE, TIERS, canDemote, canPromote, clampTier, daysLeftInWeek, leagueSource, userWeekXp, zoneFor } from '../lib/league';
import { TopBar } from '../components/ui/TopBar';
import { BottomNav } from '../components/ui/BottomNav';
import { Avatar } from '../components/Avatar';
import { LeagueBadge, RankMedal, ZoneDivider } from '../components/LeagueArt';
import { Zlatko } from '../characters/Zlatko';
import { navigate } from '../lib/router';
import { Button } from '../components/ui/Button';
import s from './League.module.css';

interface Props {
  onStreak?: () => void;
  onHearts?: () => void;
  onXp?: () => void;
}

export default function League({ onStreak, onHearts, onXp }: Props) {
  const xpByDay = useGame((g) => g.xpByDay);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const myName = useGame((g) => g.name);
  const tier = clampTier(useGame((g) => g.leagueTier));
  const now = useMemo(() => new Date(), []);
  const mine = userWeekXp(xpByDay, now);
  const rows = useMemo(() => leagueSource.standings(mine, now, tier), [mine, now, tier]);
  const myRank = rows.findIndex((r) => r.isYou) + 1;
  const myZone = zoneFor(myRank, rows.length, tier);
  const left = daysLeftInWeek(now);
  const ahead = myRank > 1 ? rows[myRank - 2] : null;
  const league = TIERS[tier].name;

  const mood = mine === 0 ? 'idle' : myRank === 1 || myZone === 'up' ? 'celebrate' : myZone === 'down' ? 'worried' : 'idle';
  const line =
    mine === 0
      ? 'Finish a lesson to join this week’s race.'
      : myRank === 1
        ? 'You’re top of the league! Zlatko is doing a happy hop.'
        : myZone === 'up'
          ? 'You’re in the promotion zone. Hold on to it!'
          : myZone === 'down' && ahead
            ? `Demotion zone! ${ahead.xp - mine || 1} XP lifts you past ${ahead.name}.`
            : ahead
              ? `Only ${Math.max(1, ahead.xp - mine)} XP to overtake ${ahead.name}.`
              : 'Every lesson counts. Let’s climb!';

  const sub = canPromote(tier) ? `Top ${PROMOTE} move up to the ${TIERS[tier + 1].name} League` : 'The top of the ladder: stay in the top 8';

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
              {league} League
            </h1>
            <p className={s.sub}>
              {sub} · <b>{left} day{left === 1 ? '' : 's'} left</b>
            </p>
          </div>
        </div>

        <div className={s.zline}>
          <Zlatko state={mood} size={70} cosmetic={cosmetic} />
          <p>{line}</p>
        </div>

        <ol className={s.list} data-testid="league-table">
          {rows.map((r, i) => {
            const rank = i + 1;
            const zone = zoneFor(rank, rows.length, tier);
            return (
              <Fragment key={r.id}>
                {rank === rows.length - DEMOTE + 1 && canDemote(tier) && <ZoneDivider kind="down" />}
                <motion.li
                  className={`${s.row} ${r.isYou ? s.you : ''}`}
                  data-you={r.isYou ? '' : undefined}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                >
                  <span className={`${s.rank} ${zone ? s[zone] : ''}`}>{rank <= 3 ? <RankMedal rank={rank as 1 | 2 | 3} size={34} /> : rank}</span>
                  <Avatar name={r.isYou ? myName || 'You' : r.name} size={42} />
                  <span className={s.name}>
                    <span className={s.nameText}>{r.isYou && myName ? myName : r.name}</span>
                    <em>{r.from}</em>
                  </span>
                  <span className={s.xp}>{r.xp} XP</span>
                </motion.li>
                {rank === PROMOTE && canPromote(tier) && <ZoneDivider kind="up" />}
              </Fragment>
            );
          })}
        </ol>
        {rows.length > 0 && <p className={s.note}>Rivals are simulated on this device for now. Friends' leagues can sync once Slovingo has a server.</p>}
        <Button block onClick={() => navigate('/')}>
          Earn XP
        </Button>
      </div>
      <BottomNav active="league" />
    </div>
  );
}
