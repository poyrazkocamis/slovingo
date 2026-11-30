import { motion } from 'motion/react';
import { TIERS, zoneFor, rowsAround, type LeagueNudge } from '../lib/league';
import { useGame } from '../store/game';
import { Avatar } from '../components/Avatar';
import { LeagueBadge, RankMedal } from '../components/LeagueArt';
import s from './LeagueNudge.module.css';

const ROW_H = 64; // row height incl. gap: how far your row slides when you pass someone

/**
 * After-lesson league interstitial: "You moved up to #2!" or "You're 8 XP from moving up!", with the rows around you.
 * Only shown when it says something (see `leagueNudge`).
 */
export function LeagueNudgeSlide({ nudge, tier }: { nudge: LeagueNudge; tier: number }) {
  const myName = useGame((g) => g.name);
  const rows = rowsAround(nudge.rows, 3);
  const moved = nudge.kind === 'movedUp';
  const passedId = moved ? nudge.rows[nudge.rank]?.id : null;
  const inZone = zoneFor(nudge.rank, nudge.rows.length, tier) === 'up';
  const league = TIERS[tier].name;

  return (
    <div className={s.wrap} data-testid="league-nudge">
      <motion.div initial={{ scale: 0.4, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 13 }}>
        <LeagueBadge tier={tier} size={96} />
      </motion.div>
      <h2 className={s.title}>{moved ? `You moved up to #${nudge.rank}!` : `You're ${nudge.gap} XP from moving up!`}</h2>
      <p className={s.sub}>
        {moved ? (
          <>
            You passed <b>{nudge.other}</b>
            {nudge.rankBefore - nudge.rank > 1 ? ` and ${nudge.rankBefore - nudge.rank - 1} more` : ''} in the {league} League.
          </>
        ) : (
          <>
            {nudge.gap <= 15 ? 'One more lesson' : 'A couple more lessons'} and you pass <b>{nudge.other}</b>.
          </>
        )}
      </p>

      <ol className={s.list}>
        {rows.map((r, i) => {
          const rank = nudge.rows.indexOf(r) + 1;
          const slide = moved && r.isYou ? ROW_H : moved && r.id === passedId ? -ROW_H : 0;
          return (
            <motion.li
              key={r.id}
              className={`${s.row} ${r.isYou ? s.you : ''}`}
              style={{ zIndex: r.isYou ? 2 : 1 }}
              initial={{ opacity: slide ? 1 : 0, y: slide || 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={slide ? { type: 'spring', stiffness: 260, damping: 18, delay: 0.55 } : { delay: 0.15 + i * 0.06 }}
            >
              <span className={s.rank}>{rank <= 3 ? <RankMedal rank={rank as 1 | 2 | 3} size={28} /> : rank}</span>
              <Avatar name={r.isYou ? myName || 'You' : r.name} size={38} />
              <span className={s.name}>{r.isYou ? myName || 'You' : r.name}</span>
              <span className={s.xp}>{r.xp} XP</span>
            </motion.li>
          );
        })}
      </ol>
      {inZone && (
        <motion.span className={s.zone} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1, type: 'spring', stiffness: 420, damping: 14 }}>
          In the promotion zone
        </motion.span>
      )}
    </div>
  );
}
