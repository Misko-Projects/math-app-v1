// The Garden Terraces as a workshop module (02 §5.6; 05 §4 W6). The request is played on the shared
// workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons, in-world),
// with the garden's scene: the meadow at the foot, the bed and the potting shed, one place for each
// carrot the request promises. Every right answer puts the next carrot in place (`../play/tray`);
// an answer about rows and columns grows the bed, split by a fence where the item or the child
// split it (`./bed`); a wrong answer shows the empty dug bed. At the end the carrots go to the
// Storehouse. A child who leaves before the end (Home) keeps the carrots grown.

import { useMemo } from 'react';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import { createTrayTally, rewardUnits } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { GardenParade } from './GardenParade';
import { CarrotFlight, GardenBottom, gardenGround } from './GardenScene';

export default function GardenTerracesWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const reward = rewardUnits(request.reward.materials);
  const tally = useMemo(() => createTrayTally(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'garden-terraces',
      done: 'ui.garden.done',
      ground: gardenGround,
      bottom: (p, moment) => (
        <GardenBottom
          done={p.done}
          total={p.total}
          reward={reward}
          tally={tally}
          moment={moment}
        />
      ),
      over: (p, moment) => (
        <CarrotFlight
          earned={p.materialEarned}
          reward={reward}
          phase={moment.phase}
          cue={moment.cue}
          tally={tally}
          momentKey={moment.key}
        />
      ),
      parade: (summary) => <GardenParade made={rewardUnits(summary.materials)} />,
    }),
    [reward, tally],
  );

  return (
    <RequestPlay
      runner={runner}
      scene={scene}
      onLeave={(summary) =>
        onExit(
          summary.reason === 'wind-down'
            ? 'wind-down'
            : summary.reason === 'child-exit'
              ? 'child-exit'
              : 'completed',
        )
      }
    />
  );
}
