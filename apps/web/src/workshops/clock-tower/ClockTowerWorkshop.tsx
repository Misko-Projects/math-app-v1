// The Clock Tower & Ferry as a workshop module (02 §5.6; 05 §4 W9). The request is played on the
// shared workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons,
// in-world), with the harbour's scene: the jetty, the tower with its ticket window, one place for
// each ticket the request promises. Every right answer puts the next ticket in place
// (`../play/tray`) and a stamped ticket at the window; a wrong answer shows a blank ticket there.
// At the end the tickets go to the Storehouse, and the ferry shows whether the tower's next level
// (which brings a Clockfish by the ferry) can now be built (`./ferry`): this workshop writes no
// event of its own. A child who leaves before the end (Home) keeps the tickets earned.

import { useEffect, useMemo, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import { createTrayTally, rewardUnits } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { type FerryState, ferryState } from './ferry';
import { TowerParade } from './TowerParade';
import { TicketFlight, TowerBottom, towerGround } from './TowerScene';

export default function ClockTowerWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const reward = rewardUnits(request.reward.materials);
  const tally = useMemo(() => createTrayTally(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'clock-tower',
      done: 'ui.tower.done',
      ground: towerGround,
      bottom: (p, moment) => (
        <TowerBottom done={p.done} total={p.total} reward={reward} tally={tally} moment={moment} />
      ),
      over: (p, moment) => (
        <TicketFlight
          earned={p.materialEarned}
          reward={reward}
          phase={moment.phase}
          cue={moment.cue}
          tally={tally}
          momentKey={moment.key}
        />
      ),
      parade: (summary) => <Parade made={rewardUnits(summary.materials)} />,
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

/**
 * The parade on screen: the ferry's state is read once from the island and the Storehouse as they
 * are when the summary shows (the request's tickets are already there: `material.produced`).
 */
function Parade({ made }: { made: number }) {
  const { store, content } = useAppServices();
  const { gameData } = content.store;
  const [ferry, setFerry] = useState<FerryState | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all([store.island(), store.inventory()])
      .then(([island, inventory]) => {
        if (live) setFerry(ferryState(gameData, island, inventory));
      })
      .catch(() => {
        // The ferry is decoration: when the island cannot be read, it stays out on the water.
        if (live) setFerry('out');
      });
    return () => {
      live = false;
    };
  }, [store, gameData]);
  return <TowerParade made={made} ferry={ferry} />;
}
