/** Chest contents + cosmetic catalogue. */

export interface Cosmetic {
  id: string;
  name: string;
  kind: 'scarf' | 'hat';
  colors: [string, string, string]; // base, shadow, accent
  note: string;
}

export const COSMETICS: Cosmetic[] = [
  { id: 'scarf-soca', name: 'Soča scarf', kind: 'scarf', colors: ['#12b3ae', '#0a8783', '#c6f1ee'], note: 'The colour of the river.' },
  { id: 'scarf-poppy', name: 'Poppy scarf', kind: 'scarf', colors: ['#ff5c5c', '#d93b3f', '#ffffff'], note: 'Bold and cosy.' },
  { id: 'scarf-nagelj', name: 'Carnation scarf', kind: 'scarf', colors: ['#ffffff', '#d7e2e3', '#ff5c5c'], note: 'Red carnations, a classic Slovenian motif.' },
  { id: 'scarf-gold', name: 'Golden scarf', kind: 'scarf', colors: ['#ffbd2e', '#e0930a', '#fff0c4'], note: 'Matches the horns.' },
  { id: 'scarf-tricolor', name: 'Tricolour scarf', kind: 'scarf', colors: ['#ffffff', '#3a8ef0', '#ff5c5c'], note: 'White, blue and red.' },
  { id: 'hat-alpine', name: 'Alpine hat', kind: 'hat', colors: ['#3cc062', '#24934a', '#ffbd2e'], note: 'For hiking up to Triglav.' },
];

export const DEFAULT_COSMETIC = 'scarf-soca';

export type ChestReward =
  | { kind: 'xp'; amount: number }
  | { kind: 'freeze'; amount: number }
  | { kind: 'boost'; lessons: number }
  | { kind: 'cosmetic'; id: string };

/** Wood < silver < gold: the tier sets the chest's look and the size of what's inside. */
export type ChestTier = 'wood' | 'silver' | 'gold';
export const CHEST_TIERS: ChestTier[] = ['wood', 'silver', 'gold'];

export interface PendingChest {
  id: string;
  source: string; // human label: 'Checkpoint', 'Daily goal', '7-day streak'
  tier: ChestTier;
}

/** XP inside a chest of each tier (wood picks one of three amounts). */
export const CHEST_XP: Record<ChestTier, number[]> = { wood: [20, 25, 30], silver: [35, 40], gold: [50] };
/** Chance a silver / gold chest holds a look Zlatko doesn't own yet (wood only as the last fallback). */
const COSMETIC_CHANCE: Record<ChestTier, number> = { wood: 0, silver: 0.25, gold: 0.5 };

/** Roll a chest. `rand` is injectable for tests. */
export function rollChest(tier: ChestTier, owned: string[], rand: () => number = Math.random): ChestReward {
  const r = rand();
  const unowned = COSMETICS.filter((c) => !owned.includes(c.id));
  if (unowned.length && r < COSMETIC_CHANCE[tier]) return { kind: 'cosmetic', id: unowned[Math.floor(rand() * unowned.length)].id };
  const xps = CHEST_XP[tier];
  if (r < 0.35) return { kind: 'xp', amount: xps[Math.min(xps.length - 1, Math.floor(rand() * xps.length))] };
  if (r < 0.6) return { kind: 'freeze', amount: tier === 'gold' ? 2 : 1 };
  if (r < 0.8) return { kind: 'boost', lessons: tier === 'wood' ? 2 : 3 };
  if (unowned.length) return { kind: 'cosmetic', id: unowned[Math.floor(rand() * unowned.length)].id };
  return { kind: 'xp', amount: 30 };
}

export function describeReward(r: ChestReward): { title: string; sub: string } {
  switch (r.kind) {
    case 'xp':
      return { title: `+${r.amount} XP`, sub: 'Straight into your weekly total.' };
    case 'freeze':
      return r.amount > 1 ? { title: `${r.amount} streak freezes`, sub: `Protects your streak for ${r.amount} missed days.` } : { title: 'Streak freeze', sub: 'Protects your streak for one missed day.' };
    case 'boost':
      return { title: 'Double XP', sub: `Your next ${r.lessons} lessons earn 2× XP.` };
    case 'cosmetic': {
      const c = COSMETICS.find((x) => x.id === r.id);
      return { title: c?.name ?? 'New look', sub: c?.note ?? '' };
    }
  }
}
