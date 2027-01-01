// The Builder's Yard as a workshop module (02 §5.6; 05 §4 W10). The request is played on the
// shared workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons,
// in-world), with the yard's scene: the log heap, the shed with its workbench, one place for each
// unit the request promises, in the order the runner pays them (glass, beam, glass, …:
// `./payOrder`). Every right answer that pays a unit puts that product in its place
// (`../play/tray`) and shows it made at the yard's end; a wrong answer shows the empty frame or
// the bare sawhorse the next place waits for. At the end the glass and beams go to the
// Storehouse: this workshop writes no event of its own. A child who leaves before the end (Home)
// keeps what was made.

import { useMemo } from 'react';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import { createTrayTally } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { payOrder } from './payOrder';
import { YardParade } from './YardParade';
import { createPaidLedger, YardBottom, YardFlight, yardGround } from './YardScene';

export default function BuildersYardWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const order = useMemo(() => payOrder(request.reward.materials), [request.reward.materials]);
  const tally = useMemo(() => createTrayTally(), []);
  const ledger = useMemo(() => createPaidLedger(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'builders-yard',
      done: 'ui.yard.done',
      ground: yardGround,
      bottom: (p, moment) => (
        <YardBottom
          done={p.done}
          total={p.total}
          order={order}
          tally={tally}
          ledger={ledger}
          moment={moment}
        />
      ),
      over: (p, moment) => (
        <YardFlight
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
        <YardParade glass={summary.materials.glass ?? 0} beams={summary.materials.beam ?? 0} />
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
