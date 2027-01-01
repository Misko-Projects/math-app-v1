// The Bakery as a workshop module (02 §5.6; 05 §4 W7). The request is played on the shared
// workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons, in-world),
// with the Bakery's scene: the bakery floor at the foot, the counter and the bread oven, one place
// for each loaf the request promises. Every right answer puts the next loaf in place
// (`../play/tray`); a fraction shows on the counter's measuring line, a share's leftovers go to the
// seagull (`./counter`); a wrong answer shows flat bread. At the end the bread goes to the
// Storehouse. A child who leaves before the end (Home) keeps the bread baked.

import { useMemo } from 'react';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import { createTrayTally, rewardUnits } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { BakeryParade } from './BakeryParade';
import { BakeryBottom, BreadFlight, bakeryGround } from './BakeryScene';

export default function BakeryWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const reward = rewardUnits(request.reward.materials);
  const tally = useMemo(() => createTrayTally(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'bakery',
      done: 'ui.bakery.done',
      ground: bakeryGround,
      bottom: (p, moment) => (
        <BakeryBottom done={p.done} total={p.total} reward={reward} tally={tally} moment={moment} />
      ),
      over: (p, moment) => (
        <BreadFlight
          earned={p.materialEarned}
          reward={reward}
          phase={moment.phase}
          cue={moment.cue}
          tally={tally}
          momentKey={moment.key}
        />
      ),
      parade: (summary) => <BakeryParade made={rewardUnits(summary.materials)} />,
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
