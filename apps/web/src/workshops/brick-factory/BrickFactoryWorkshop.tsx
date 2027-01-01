// The Brick Factory as a workshop module (02 §5.6; 05 §4 W5). The request is played on the shared
// workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons, in-world),
// with the factory's scene: the clay yard at the foot, the kiln with its fuses and trades, one
// place for each brick the request promises. Every right answer puts the next brick in place (the
// runner's count, `../play/tray`); an order that regroups shows its fuses or trades (`./fuse`),
// and a wrong answer the clay lump. At the end the bricks go to the Storehouse. A child who leaves
// before the end (Home) keeps the bricks made.

import { useMemo } from 'react';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import { createTrayTally, rewardUnits } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { FactoryParade } from './FactoryParade';
import { BrickFlight, FactoryBottom, factoryGround } from './FactoryScene';

export default function BrickFactoryWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const reward = rewardUnits(request.reward.materials);
  const tally = useMemo(() => createTrayTally(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'brick-factory',
      done: 'ui.factory.done',
      ground: factoryGround,
      bottom: (p, moment) => (
        <FactoryBottom
          done={p.done}
          total={p.total}
          reward={reward}
          tally={tally}
          moment={moment}
        />
      ),
      over: (p, moment) => (
        <BrickFlight
          earned={p.materialEarned}
          reward={reward}
          phase={moment.phase}
          cue={moment.cue}
          tally={tally}
          momentKey={moment.key}
        />
      ),
      parade: (summary) => <FactoryParade made={rewardUnits(summary.materials)} />,
    }),
    [reward, tally],
  );

  return (
    <RequestPlay
      runner={runner}
      request={request}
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
