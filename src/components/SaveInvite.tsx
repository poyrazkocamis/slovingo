import { motion } from 'motion/react';
import { useGame } from '../store/game';
import { useAccount } from '../cloud/account';
import { navigate } from '../lib/router';
import { Zlatko } from '../characters/Zlatko';
import { Button } from './ui/Button';
import { BottomSheet } from './Sheets';
import { CloudIcon } from './icons';
import s from './SaveInvite.module.css';

const seen = () => useAccount.setState({ inviteSeen: true });

/** Once, after the first lesson: "Save your progress". Either button closes it for good. */
export function SaveInviteSheet() {
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const xp = useGame((g) => g.xpTotal);
  return (
    <BottomSheet onClose={seen}>
      <div className={s.head} data-testid="save-invite">
        <motion.div initial={{ y: 30, scale: 0.8 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
          <Zlatko state="happy" size={110} cosmetic={cosmetic} />
        </motion.div>
        <div>
          <h2 className={s.title}>Save your progress</h2>
          <p className={s.text}>
            Your first <b>{xp} XP</b> live only on this phone. Sign in with your email to keep them safe and join the weekly league.
          </p>
        </div>
      </div>
      <Button
        block
        icon={<CloudIcon size={24} />}
        onClick={() => {
          seen();
          navigate('/signin');
        }}
        data-testid="save-invite-yes"
      >
        Save my progress
      </Button>
      <Button block variant="ghost" onClick={seen}>
        Maybe later
      </Button>
    </BottomSheet>
  );
}

/** A compact card for Profile: guests get the invitation, signed-in learners their status. */
export function SaveCard() {
  return (
    <button className={s.card} onClick={() => navigate('/signin')} data-testid="save-card">
      <span className={s.cardIcon}>
        <CloudIcon size={30} />
      </span>
      <span className={s.cardText}>
        <b>Save your progress</b>
        <em>Sign in to keep your XP safe and join the league.</em>
      </span>
    </button>
  );
}
