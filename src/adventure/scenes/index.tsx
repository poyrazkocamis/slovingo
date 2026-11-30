/**
 * Backdrops for adventure scenes. Each is drawn on a 375×500 grid in two layers (back, front) so cast sprites
 * can stand behind the counter or in front of it. `cast` places sprites in % of the box: `x` is the centre,
 * `bottom` the baseline from the top, `size` the sprite width.
 */
import type { ComponentType } from 'react';
import type { CastId } from '../../characters/names';
import type { Adventure } from '../../content/adventures';
import { PekarnaBack, PekarnaFront } from './Pekarna';

export interface SceneArt {
  Back: ComponentType<{ adventure: Adventure }>;
  Front: ComponentType<{ adventure: Adventure; paid: boolean }>;
  cast: { who: CastId; x: number; bottom: number; size: number; layer: 'back' | 'front' }[];
}

export const SCENES: Record<string, SceneArt> = {
  pekarna: {
    Back: ({ adventure }) => <PekarnaBack board={adventure.hotspots.find((h) => h.card)?.card} />,
    Front: ({ paid }) => <PekarnaFront till={paid ? '5,00 €' : '0,00 €'} />,
    cast: [
      { who: 'gregor', x: 40, bottom: 80, size: 62, layer: 'back' },
      { who: 'marta', x: 86, bottom: 101, size: 40, layer: 'front' },
    ],
  },
};
