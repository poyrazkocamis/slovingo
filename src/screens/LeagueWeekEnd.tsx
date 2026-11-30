import { motion } from 'motion/react';
import { useEffect } from 'react';
import { TIERS, TOP_TIER, PROMOTE, type LeagueWeekResult } from '../lib/league';
import { useGame } from '../store/game';
import { Zlatko, type ZlatkoState } from '../characters/Zlatko';
import { Button } from '../components/ui/Button';
import { Confetti } from '../components/Confetti';
import { LeagueBadge, RankMedal } from '../components/LeagueArt';
import { sfx } from '../lib/sound';
import s from './LeagueWeekEnd.module.css';

/** Week-end result: promoted / stayed / demoted, shown once on the first open of a new week. */
export function LeagueWeekEnd({ result, onClose }: { result: LeagueWeekResult; onClose: () => void }) {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const { outcome, rank, fromTier, toTier, xp } = result;
  const from = TIERS[fromTier].name;
  const to = TIERS[toTier].name;
  const champion = outcome === 'stayed' && toTier === TOP_TIER && rank <= PROMOTE;
  const mood: ZlatkoState = outcome === 'promoted' || champion ? 'celebrate' : outcome === 'demoted' ? 'sad' : 'happy';

  useEffect(() => {
    const t = setTimeout(() => (outcome === 'promoted' || champion ? sfx.levelUp() : outcome === 'stayed' ? sfx.correct() : sfx.whoosh()), 450);
    return () => clearTimeout(t);
  }, [outcome, champion]);

  const title = outcome === 'promoted' ? 'Promoted!' : champion ? 'Still on the summit!' : outcome === 'stayed' ? 'Week complete!' : 'Dropped a league';
  const body =
    outcome === 'promoted'
      ? `You finished #${rank} in the ${from} League. Welcome to the ${to} League!`
      : champion
        ? `#${rank} in the ${to} League, the top of the ladder. Zlatorog himself would be proud.`
        : outcome === 'stayed'
          ? `You finished #${rank}, so you stay in the ${to} League. New week, new race!`
          : `You finished #${rank} in the ${from} League and moved down to ${to}. A fresh week starts now: let's climb back!`;

  return (
    <motion.div className={`${s.wrap} ${s[outcome]}`} data-testid="league-weekend" data-outcome={outcome} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {(outcome === 'promoted' || champion) && <Confetti originY={0.3} />}
      <div className={s.top}>
        <div className={s.badges}>
          {fromTier !== toTier && (
            <motion.div className={s.old} initial={{ x: 0, scale: 1, opacity: 1 }} animate={{ x: outcome === 'promoted' ? -124 : 124, scale: 0.5, opacity: 0.6 }} transition={{ delay: 0.5, duration: 0.5, ease: 'easeInOut' }}>
              <LeagueBadge tier={fromTier} size={120} muted />
            </motion.div>
          )}
          <motion.div
            className={s.new}
            initial={fromTier !== toTier ? { scale: 0, y: outcome === 'promoted' ? -60 : 40 } : { scale: 0.6 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ delay: fromTier !== toTier ? 0.85 : 0.2, type: 'spring', stiffness: 320, damping: 12 }}
          >
            <LeagueBadge tier={toTier} size={132} />
          </motion.div>
        </div>
        <p className={s.kicker}>{to} League</p>
        <h1 className={`${s.title} ${champion ? s.summit : ''}`}>{title}</h1>
        <p className={s.body}>{body}</p>
        <div className={s.stats}>
          <span className={s.stat}>
            {rank <= 3 ? <RankMedal rank={rank as 1 | 2 | 3} size={32} /> : <b className={s.rankNum}>#{rank}</b>}
            <span>Final rank</span>
          </span>
          <span className={s.stat}>
            <b>{xp}</b>
            <span>XP that week</span>
          </span>
        </div>
        <div className={s.zlatko}>
          <Zlatko state={mood} size={132} cosmetic={cosmetic} />
        </div>
      </div>
      <Button block variant={outcome === 'promoted' || champion ? 'gold' : 'primary'} onClick={onClose}>
        Continue
      </Button>
    </motion.div>
  );
}
