import { motion } from 'motion/react';
import { navigate } from '../../lib/router';
import { sfx } from '../../lib/sound';
import { ChestIcon, MapIcon, PracticeIcon, ProfileIcon, ShieldIcon } from '../icons';
import s from './BottomNav.module.css';

const TABS = [
  { id: '', label: 'Learn', Icon: MapIcon },
  { id: 'practice', label: 'Practice', Icon: PracticeIcon },
  { id: 'quests', label: 'Quests', Icon: ChestIcon },
  { id: 'league', label: 'League', Icon: ShieldIcon },
  { id: 'profile', label: 'Profile', Icon: ProfileIcon },
];

export function BottomNav({ active, badge }: { active: string; badge?: Record<string, number> }) {
  return (
    <nav className={s.nav}>
      {TABS.map(({ id, label, Icon }) => {
        const on = active === id;
        return (
          <button
            key={label}
            className={s.tab}
            aria-label={label}
            aria-current={on ? 'page' : undefined}
            onClick={() => {
              sfx.tap();
              navigate(`/${id}`);
            }}
          >
            <span className={`${s.pill} ${on ? s.on : ''}`}>
              <motion.span animate={on ? { y: [0, -5, 0], scale: [1, 1.12, 1] } : {}} transition={{ duration: 0.35 }}>
                <Icon size={30} />
              </motion.span>
              {badge?.[id] ? <span className={s.badge}>{badge[id]}</span> : null}
            </span>
            <span className={`${s.label} ${on ? s.labelOn : ''}`}>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
