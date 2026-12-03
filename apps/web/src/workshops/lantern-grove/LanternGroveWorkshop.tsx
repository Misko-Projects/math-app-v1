// Lantern Grove as a workshop module (02 §5.6; 05 §4 W2). The request is played on the shared
// workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons, in-world),
// with the grove's scene: its ground at dusk, fireflies in place of the rotation sprites (the
// dressing, render-only), a light that flies from each right answer into the next lantern of the
// string, and at the end the lanterns carried to the Storehouse. A child who leaves early (Home)
// keeps the lights made: the runner writes them however the request ends.

import { useMemo } from 'react';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import type { AppWorkshopProps } from '../types';
import { groveDressing } from './dressing';
import { GroveParade } from './GroveParade';
import { createGroveTally, GroveBottom, groveGround, LightFlight } from './GroveScene';

/** The lights a request made (the summary's materials). */
export function rewardUnits(materials: Readonly<Record<string, number | undefined>>): number {
  return Object.values(materials).reduce<number>((sum, n) => sum + (n ?? 0), 0);
}

export default function LanternGroveWorkshop({ runner, onExit }: AppWorkshopProps) {
  const tally = useMemo(() => createGroveTally(), []);

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'lantern-grove',
      done: 'ui.grove.done',
      ground: groveGround,
      dressing: groveDressing,
      bottom: (p, moment) => <GroveBottom total={p.total} tally={tally} moment={moment} />,
      over: (p, moment) => (
        <LightFlight done={p.done} earned={p.materialEarned} tally={tally} momentKey={moment.key} />
      ),
      parade: (summary) => (
        <GroveParade made={rewardUnits(summary.materials as Record<string, number | undefined>)} />
      ),
    }),
    [tally],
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
