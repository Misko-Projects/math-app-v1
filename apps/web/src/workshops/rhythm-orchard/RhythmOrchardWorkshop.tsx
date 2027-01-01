// The Rhythm Orchard as a workshop module (02 §5.6; 05 §4 W12). The request is played on the
// shared workshop screen (`../play/RequestPlay`: the runner, the feedback flow and the lessons,
// in-world), with the orchard's scene: the tree with the one ripe fruit waiting, the bandstand,
// one place per fruit the request promises. Every right answer picks the fruit (`../play/tray`).
// The fruit sways to the child's own pace on the fact on screen (`./pacing`), set when the
// question appears. For a child in grade 1+ with `timedChallenges` on, the ghost marks where their
// own best run had got (`./ghost`). At the end the fruit goes to the Storehouse: this workshop
// writes no event of its own. A child who leaves before the end (Home) keeps what was picked.

import type { AnyEventEnvelope } from '@number-island/shared';
import { useUiPreferences } from '@number-island/ui';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppServices, useChildSettings } from '@/app/AppServices';
import { useSession } from '@/app/session/SessionProvider';
import { createPaidLedger, payOrder } from '../play/payOrder';
import { type PlayScene, RequestPlay, type SceneMoment } from '../play/RequestPlay';
import { createTrayTally, type TrayTally, useTrayTally } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { bestRun, ghostPlace, ghostShown, liveThinking, type Run } from './ghost';
import { OrchardParade } from './OrchardParade';
import { FruitFlight, isOrchardProduct, OrchardBottom, orchardGround } from './OrchardScene';
import { beatMs, createBeatBook, paceFor, paceSamples } from './pacing';

export default function RhythmOrchardWorkshop({
  request,
  runner,
  onExit,
  childId,
}: AppWorkshopProps) {
  const { store, content } = useAppServices();
  const isK = useUiPreferences().ageMode === 'k';
  const settings = useChildSettings(childId);
  const order = useMemo(
    () => payOrder(request.reward.materials, isOrchardProduct),
    [request.reward.materials],
  );
  const tally = useMemo(() => createTrayTally(), []);
  const ledger = useMemo(() => createPaidLedger(), []);
  const ghostMemo = useMemo<GhostMemo>(() => ({ lit: 0, at: null, show: null }), []);
  const sessionId = useSession().session?.sessionId ?? '';

  // The log as it was when the request began: the child's pace, and their best run. The request
  // is played only once it has loaded, so the first question's beat is the child's own too.
  const [log, setLog] = useState<readonly AnyEventEnvelope[] | null>(null);
  useEffect(() => {
    let alive = true;
    // A log that cannot be read is no reason to stop play: the request is played at the
    // content's pace, without a ghost.
    store.events().then(
      (events) => alive && setLog(events),
      () => alive && setLog([]),
    );
    return () => {
      alive = false;
    };
  }, [store]);
  const samples = useMemo(() => paceSamples(log ?? [], childId), [log, childId]);
  const showGhost = ghostShown(isK, settings?.timedChallenges);
  const best = useMemo(
    () => (showGhost && log ? bestRun(log, childId, order.length) : null),
    [showGhost, log, childId, order.length],
  );

  // The beat of each question, fixed when it first appears: never changed while it is open.
  const beats = useMemo(() => createBeatBook(), []);
  const graph = content.store.graph;
  const beatFor = useCallback(
    (moment: SceneMoment): number =>
      beats(moment.key, () =>
        beatMs(paceFor(samples, moment.item ?? { skillId: '', params: {} }, graph, isK).ms),
      ),
    [beats, samples, graph, isK],
  );

  const scene = useMemo<PlayScene>(
    () => ({
      workshop: 'rhythm-orchard',
      done: 'ui.orchard.done',
      ground: orchardGround,
      bottom: (p, moment) => (
        <GhostedBottom
          best={best}
          tally={tally}
          childId={childId}
          requestId={request.id}
          sessionId={sessionId}
          memo={ghostMemo}
          render={(ghostAt) => (
            <OrchardBottom
              done={p.done}
              total={p.total}
              order={order}
              tally={tally}
              ledger={ledger}
              moment={moment}
              beatMs={beatFor(moment)}
              ghostAt={ghostAt}
            />
          )}
        />
      ),
      over: (p, moment) => (
        <FruitFlight
          earned={p.materialEarned}
          order={order}
          phase={moment.phase}
          cue={moment.cue}
          tally={tally}
          ledger={ledger}
          momentKey={moment.key}
        />
      ),
      parade: (summary) => <OrchardParade picked={summary.materials.fruit ?? 0} />,
    }),
    [order, tally, ledger, best, childId, request.id, sessionId, ghostMemo, beatFor],
  );

  if (log === null) return null;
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

/** The ghost's last place and the pick it was asked at: kept while the band is away (a break). */
interface GhostMemo {
  lit: number;
  at: number | null;
  /** The band on screen now: a read that answers after a break reaches the band that came back. */
  show: ((at: number | null) => void) | null;
}

/**
 * The ghost's place, asked again each time a fruit is picked (the tray's count rises): this
 * request's thinking time so far (`liveThinking`), against the best run. Never while the child
 * thinks: back from the break offer, the band shows the place it had, until the next pick.
 */
function GhostedBottom({
  best,
  tally,
  childId,
  requestId,
  sessionId,
  memo,
  render,
}: {
  best: Run | null;
  tally: TrayTally;
  childId: string;
  requestId: string;
  sessionId: string;
  memo: GhostMemo;
  render: (ghostAt: number | null) => React.ReactNode;
}) {
  const { store } = useAppServices();
  const { lit } = useTrayTally(tally);
  const [ghostAt, setGhostAt] = useState<number | null>(memo.at);
  useEffect(() => {
    memo.show = setGhostAt;
    // A read that answered while the band was away (a break) is shown as the band comes back.
    setGhostAt(memo.at);
    return () => {
      if (memo.show === setGhostAt) memo.show = null;
    };
  }, [memo]);
  useEffect(() => {
    if (!best || lit === 0 || lit === memo.lit) return;
    // Asked once per pick: a break that comes before the answer does not ask again.
    memo.lit = lit;
    store.events().then(
      (events) => {
        if (memo.lit !== lit) return; // a newer pick asked again
        memo.at = ghostPlace(best, liveThinking(events, childId, requestId, sessionId));
        memo.show?.(memo.at);
      },
      () => {},
    );
  }, [best, lit, store, childId, requestId, sessionId, memo]);
  return <>{render(best ? ghostAt : null)}</>;
}
