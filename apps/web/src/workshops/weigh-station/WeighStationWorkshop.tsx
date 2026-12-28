// The Weigh Station & Lookout as a workshop module (02 §5.6; 05 §4 W11). The request is played on
// the shared workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons,
// in-world), with the station's scene: the cargo heap on the quay, the station with its lookout,
// one place for each unit the request promises, in the order the runner pays them (rope, flag,
// rope, …: `../play/payOrder`). Every right answer that pays a unit puts that product in its place
// (`../play/tray`) and shows it made at the quay's end; a wrong answer shows the bare bollard or
// the bare mast the next place waits for. At the end the rope and flags go to the Storehouse: this
// workshop writes no event of its own. A child who leaves before the end (Home) keeps what was
// made.

import { useMemo } from 'react';
import { createPaidLedger, payOrder } from '../play/payOrder';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import { createTrayTally } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { StationParade } from './StationParade';
import { isStationProduct, StationBottom, StationFlight, stationGround } from './StationScene';

export default function WeighStationWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const order = useMemo(
    () => payOrder(request.reward.materials, isStationProduct),
    [request.reward.materials],
  );
  const tally = useMemo(() => createTrayTally(), []);
  const ledger = useMemo(() => createPaidLedger(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'weigh-station',
      done: 'ui.station.done',
      ground: stationGround,
      bottom: (p, moment) => (
        <StationBottom
          done={p.done}
          total={p.total}
          order={order}
          tally={tally}
          ledger={ledger}
          moment={moment}
        />
      ),
      over: (p, moment) => (
        <StationFlight
          earned={p.materialEarned}
          order={order}
          phase={moment.phase}
          cue={moment.cue}
          tally={tally}
          ledger={ledger}
          momentKey={moment.key}
        />
      ),
      parade: (summary) => (
        <StationParade rope={summary.materials.rope ?? 0} flags={summary.materials.flag ?? 0} />
      ),
    }),
    [order, tally, ledger],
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
