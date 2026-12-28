// The Market as a workshop module (02 §5.6; 05 §4 W8). The request is played on the shared
// workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons, in-world),
// with the Market's scene: the market square at the foot, the stall's table and the stall, one
// place for each island coin the request promises. Every right answer puts the next island coin in
// place (`../play/tray`); a make-change answer shows the held count on the table, a pay or count
// answer the till (`./heldCount`); a wrong answer shows an empty paper bag. At the end the island
// coins go to the Storehouse. A child who leaves before the end (Home) keeps the coins earned.

import { useMemo } from 'react';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import { createTrayTally, rewardUnits } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { MarketParade } from './MarketParade';
import { CoinFlight, MarketBottom, marketGround } from './MarketScene';

export default function MarketWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const reward = rewardUnits(request.reward.materials);
  const tally = useMemo(() => createTrayTally(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'market',
      done: 'ui.market.done',
      ground: marketGround,
      bottom: (p, moment) => (
        <MarketBottom done={p.done} total={p.total} reward={reward} tally={tally} moment={moment} />
      ),
      over: (p, moment) => (
        <CoinFlight
          earned={p.materialEarned}
          reward={reward}
          phase={moment.phase}
          cue={moment.cue}
          tally={tally}
          momentKey={moment.key}
        />
      ),
      parade: (summary) => <MarketParade made={rewardUnits(summary.materials)} />,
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
