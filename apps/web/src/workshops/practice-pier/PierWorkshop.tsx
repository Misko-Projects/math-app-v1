// Practice Pier as a workshop module (02 §5.6): the island's request, played on the pier's screen.
// The pier's own summary screen comes before the exit, so every way out reports `completed` when
// the request ran to its end and `child-exit` otherwise; a wind-down ends the request itself.
//
// Around the shared screen the pier shows who asked and what has really been made for them (#364):
// the bench beside the beads while a task is on screen (`./PierScene`), and at the end the goods
// going to the Storehouse and the decor going to the island (`./PierParade`), read from the
// request's committed end (`./delivery`). The weekly event's turn plays on the same screen without
// this scene: nobody asked and nothing is made.

import { useMemo } from 'react';
import { useAppServices } from '@/app/AppServices';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import type { AppWorkshopProps } from '../types';
import { deliveryLine, deliveryOf, goodsMade } from './delivery';
import { PierParade } from './PierParade';
import { PierBottom } from './PierScene';

export default function PierWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const { content } = useAppServices();
  const { gameData } = content.store;
  const { reward, residentId } = request;

  const scene = useMemo<PlayScene>(() => {
    const friend = gameData.residents.find((r) => r.id === residentId);
    const products = gameData.materials;
    return {
      workshop: 'practice-pier',
      done: (summary) => deliveryLine(deliveryOf(summary, reward.decor)),
      bottom: (p, moment) => (
        <PierBottom
          done={p.done}
          total={p.total}
          friend={friend}
          goods={goodsMade(reward.materials, p.materialEarned)}
          products={products}
          cheer={moment.cue?.kind === 'right'}
        />
      ),
      parade: (summary) => {
        const delivery = deliveryOf(summary, reward.decor);
        const p = runner.progress();
        return (
          <PierParade
            friend={friend}
            delivery={delivery}
            decorArt={delivery.decor.flatMap(
              (id) => gameData.decor.find((d) => d.id === id)?.art ?? [],
            )}
            products={products}
            done={p.done}
            total={p.total}
          />
        );
      },
    };
  }, [gameData, reward, residentId, runner]);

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
