// Road Crew as a workshop module (02 §5.6; 05 §4 W1). The request is played on the shared
// workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons, in-world),
// with the crew's scene: a stretch of the island's road by day, one place on it for each stone the
// request promises; every right answer sets the next stone (the runner's count, `../play/tray`),
// and at the end one stone goes onto the road and the others to the Storehouse.
//
// The road physically extends: the parade of a request that made at least one stone lays the
// road's next stone with one of them (`paradeStone.ts`), and the island counts on to it when the
// child is back. A child who leaves before the end (Home) keeps the stones made; the road waits
// for a request played to its parade.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import type { RequestSummary } from '@/runner/TaskRunner';
import { useRaise } from '@/runner/useRequestRunner';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import { createTrayTally, rewardUnits } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { layParadeStone, stonesMade } from './paradeStone';
import { RoadCrewBottom, roadGround, StoneFlight } from './RoadCrewScene';
import { RoadParade } from './RoadParade';

export default function RoadCrewWorkshop({
  request,
  runner,
  childId,
  onExit,
  onRoadStone,
}: AppWorkshopProps) {
  const { store, content } = useAppServices();
  const raise = useRaise();
  const { gameData } = content.store;
  const [laid, setLaid] = useState<number | null | undefined>(undefined);
  // One stone per request, however often the parade renders.
  const laying = useRef<Promise<number | null> | null>(null);
  const lay = useCallback(
    (summary: RequestSummary) => {
      if (laying.current) return;
      laying.current = layParadeStone(store, childId, gameData, summary.materials);
      // The host waits for the write before the island gets the request's result.
      onRoadStone(laying.current);
      laying.current.then(setLaid, raise);
    },
    [store, childId, gameData, raise, onRoadStone],
  );

  const reward = rewardUnits(request.reward.materials);
  const tally = useMemo(() => createTrayTally(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'road-crew',
      done: 'ui.roadcrew.done',
      ground: roadGround,
      bottom: (p, moment) => (
        <RoadCrewBottom
          done={p.done}
          total={p.total}
          reward={reward}
          tally={tally}
          moment={moment}
        />
      ),
      over: (p, moment) => (
        <StoneFlight
          earned={p.materialEarned}
          reward={reward}
          phase={moment.phase}
          cue={moment.cue}
          tally={tally}
          momentKey={moment.key}
        />
      ),
      parade: (summary) => <Parade summary={summary} laid={laid} onShown={lay} />,
    }),
    [laid, lay, reward, tally],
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

/** The parade on screen: the stone is laid when it starts. */
function Parade({
  summary,
  laid,
  onShown,
}: {
  summary: RequestSummary;
  laid: number | null | undefined;
  onShown: (summary: RequestSummary) => void;
}) {
  useEffect(() => onShown(summary), [onShown, summary]);
  return <RoadParade made={stonesMade(summary.materials)} laid={laid} />;
}
