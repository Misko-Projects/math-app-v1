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
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppServices, useChildSettings } from '@/app/AppServices';
import { createPaidLedger, payOrder } from '../play/payOrder';
import { type PlayScene, RequestPlay, type SceneMoment } from '../play/RequestPlay';
import { createTrayTally, type TrayTally, useTrayTally } from '../play/tray';
import type { AppWorkshopProps } from '../types';
import { bestRun, ghostPlace, ghostShown, type Run } from './ghost';
import { OrchardParade } from './OrchardParade';
import { FruitFlight, isOrchardProduct, OrchardBottom, orchardGround } from './OrchardScene';
import { beatMs, paceFor, paceSamples } from './pacing';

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

  // The log as it was when the request began: the child's pace, and their best run.
  const [log, setLog] = useState<readonly AnyEventEnvelope[] | null>(null);
  const startedAt = useMemo(() => store.now(), [store]);
  useEffect(() => {
    let alive = true;
    void store.events().then((events) => alive && setLog(events));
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
  const beats = useRef(new Map<string | number, number>());
  const beatFor = (moment: SceneMoment): number => {
    const known = beats.current.get(moment.key);
    if (known !== undefined) return known;
    const pace = moment.item
      ? paceFor(samples, moment.item, content.store.graph, isK).ms
      : paceFor(samples, { skillId: '', params: {} }, content.store.graph, isK).ms;
    const beat = beatMs(pace);
    beats.current.set(moment.key, beat);
    return beat;
  };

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
          startedAt={startedAt}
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
    // biome-ignore lint/correctness/useExhaustiveDependencies: beatFor reads refs and the pace inputs below
    [order, tally, ledger, best, childId, startedAt, samples, isK],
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

/**
 * The ghost's place, asked again each time a fruit is picked (the tray's count rises): this run's
 * thinking time so far, from the log, against the best run. Never while the child thinks.
 */
function GhostedBottom({
  best,
  tally,
  childId,
  startedAt,
  render,
}: {
  best: Run | null;
  tally: TrayTally;
  childId: string;
  startedAt: number;
  render: (ghostAt: number | null) => React.ReactNode;
}) {
  const { store } = useAppServices();
  const { lit } = useTrayTally(tally);
  const [ghostAt, setGhostAt] = useState<number | null>(null);
  useEffect(() => {
    if (!best || lit === 0) return;
    let alive = true;
    void store.events().then((events) => {
      let now = 0;
      for (const e of events) {
        if (e.type !== 'attempt' || e.childId !== childId || e.ts < startedAt) continue;
        const a = e.payload as { workshopId: string | null; latencyMs: number };
        if (a.workshopId === 'rhythm-orchard') now += a.latencyMs;
      }
      if (alive) setGhostAt(ghostPlace(best, now));
    });
    return () => {
      alive = false;
    };
  }, [best, lit, store, childId, startedAt]);
  return <>{render(best ? ghostAt : null)}</>;
}
