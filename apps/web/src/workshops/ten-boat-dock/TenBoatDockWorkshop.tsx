// The Ten-Boat Dock as a workshop module (02 §5.6; 05 §4 W3). The request is played on the shared
// workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons, in-world),
// with the dock's scene: the water at the foot with the Ten-Boat on it, the piers, one place for
// each plank the request promises. Every right answer puts the next plank in place (the runner's
// count, `../play/tray`) and the boat shows what the answer did (`./boat`); at the end the boat
// comes home and the planks go to the Storehouse. A child who leaves before the end (Home) keeps
// the planks made.

import { useMemo } from 'react';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import { createTrayTally, rewardUnits } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { DockParade } from './DockParade';
import { DockBottom, dockGround, PlankFlight } from './DockScene';

export default function TenBoatDockWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const reward = rewardUnits(request.reward.materials);
  const tally = useMemo(() => createTrayTally(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'ten-boat-dock',
      done: 'ui.dock.done',
      ground: dockGround,
      bottom: (p, moment) => (
        <DockBottom done={p.done} total={p.total} reward={reward} tally={tally} moment={moment} />
      ),
      over: (p, moment) => (
        <PlankFlight
          earned={p.materialEarned}
          reward={reward}
          phase={moment.phase}
          cue={moment.cue}
          tally={tally}
          momentKey={moment.key}
        />
      ),
      parade: (summary) => <DockParade made={rewardUnits(summary.materials)} />,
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
