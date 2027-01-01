// The Puzzle Tower as a workshop module (02 §5.6; 05 §4 W13). The request is played on the shared
// workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons,
// in-world), with the tower's scene: the heather hill, the tower, and the one star the request is
// making, stitched a run for every finished puzzle (`./starProgress`). The request pays no
// material: its one piece of star decor (`reward.decor`) is granted by the host when the request
// is played to its end (`../decorGrant`), and the summary shows that piece. This workshop writes
// no event of its own. A child who leaves before the end loses nothing they owned; the star stays
// unearned.

import { useMemo } from 'react';
import { useAppServices } from '@/app/AppServices';
import { type PlayScene, RequestPlay } from '../play/RequestPlay';
import type { AppWorkshopProps } from '../types';
import { PuzzleParade } from './PuzzleParade';
import { PuzzleBottom, puzzleGround } from './PuzzleScene';
import { earnedPiece, summaryLine } from './starProgress';

export default function PuzzleTowerWorkshop({ request, runner, onExit }: AppWorkshopProps) {
  const { content } = useAppServices();
  const { gameData } = content.store;
  const decor = request.reward.decor;

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'puzzle-tower',
      done: (summary) => summaryLine(summary.reason, decor),
      ground: puzzleGround,
      bottom: (p, moment) => <PuzzleBottom done={p.done} total={p.total} moment={moment} />,
      parade: (summary) => {
        const id = earnedPiece(summary.reason, decor);
        const art = id ? gameData.decor.find((d) => d.id === id)?.art : undefined;
        const p = runner.progress();
        return <PuzzleParade piece={art ?? null} done={p.done} total={p.total} />;
      },
    }),
    [decor, gameData, runner],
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
