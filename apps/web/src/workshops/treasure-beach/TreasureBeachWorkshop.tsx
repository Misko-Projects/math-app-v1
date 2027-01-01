// Treasure Beach as a workshop module (02 §5.6; 05 §4 W4). The request is played on the shared
// workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons, in-world),
// with the beach's scene: the sand at the foot, the crab with its dig and its chest, one place for
// each gem the request promises. Every right answer puts the next gem in place (the runner's
// count, `../play/tray`); the dig shows how close a number-line answer came (`./closeness`), and a
// compare or order answer opens the chest or leaves it shut. At the end the gems go to the
// Storehouse. A child who leaves before the end (Home) keeps the gems made.

import { useMemo } from 'react';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import { createTrayTally, rewardUnits } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { BeachParade } from './BeachParade';
import { BeachBottom, beachGround, GemFlight } from './BeachScene';

export default function TreasureBeachWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const reward = rewardUnits(request.reward.materials);
  const tally = useMemo(() => createTrayTally(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'treasure-beach',
      done: 'ui.beach.done',
      ground: beachGround,
      bottom: (p, moment) => (
        <BeachBottom done={p.done} total={p.total} reward={reward} tally={tally} moment={moment} />
      ),
      over: (p, moment) => (
        <GemFlight
          earned={p.materialEarned}
          reward={reward}
          phase={moment.phase}
          cue={moment.cue}
          tally={tally}
          momentKey={moment.key}
        />
      ),
      parade: (summary) => <BeachParade made={rewardUnits(summary.materials)} />,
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
