// The placement adventure on the child's route (05 §10 step 4, 04 §5; Refs #26): the child helps
// their guide sort the boxes a boat left on the beach. Its own lazy chunk; the engine is loaded
// here, never in the shell (02 §6a).
//
// - The invitation: the guide asks, the line is spoken and can be heard again, one big button.
//   Home leaves to the island and writes nothing. It shows at the first entry of a local day
//   until the first probe is answered.
// - A probe: the Practice Pier's own screen (`PlayItemScreen`), so the widget gets exactly a
//   lesson's room, with "I haven't learned this" where the lightbulb sits and a row of boxes in
//   place of the beads. After every answer, right, wrong or skipped, the same thanks and the guide's
//   cheer, then the next box. Nothing says right or wrong.
// - The end of a mini-session (its budget or a frustration stop look the same): "More boxes
//   tomorrow!", then the island. The end of the placement: "All sorted!", then the island.
// - Home in the middle leaves to the island; nothing is lost (the answers are in the log).

import type {
  ChildProfile,
  InteractionEvent,
  NarrationKey,
  ResponseValue,
} from '@number-island/shared';
import {
  BigButton,
  Guide,
  HomeButton,
  IconButton,
  icons,
  ReplayButton,
  SpeechBubble,
  useGuide,
  useSpeech,
} from '@number-island/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import type { WindDownReason } from '@/app/session/SessionController';
import { useSession } from '@/app/session/SessionProvider';
import { useWindDownAfter } from '@/island/useWindDownAfter';
import { createAnswerTime } from '@/runner/answerTime';
import { childContext } from '@/runner/childContext';
import { createIdleWatch, type IdleWatch } from '@/runner/idleWatch';
import { createPlacementRunner, type PlacementRunner } from '@/runner/PlacementRunner';
import { useRaise } from '@/runner/useRequestRunner';
import { createVisibleClock } from '@/runner/visibleClock';
import { PlayFrame, PlayItemScreen } from '@/workshops/play/PlayScreen';
import { tellItem } from '@/workshops/play/tellItem';
import { pierPlayable } from '@/workshops/practice-pier/pierRequest';
import { type Adventure, adventureState, localDay, type PlacementRun } from './adventure';
import { CargoPile, CargoRow, FeltMoon } from './CargoArt';
import { inviteShownOn, markInviteShown, markRested, restedDay } from './deviceNotes';

/** How long the guide's cheer stays after an answer before the next box (the cheer's own length). */
export const CHEER_MS = 1200;

type View =
  | { kind: 'loading' }
  | { kind: 'invite'; adventure: Adventure }
  | { kind: 'probe' }
  | { kind: 'rest' }
  | { kind: 'done' };

export default function PlacementScreen({
  child,
  onDone,
  onWindDown,
}: {
  child: ChildProfile;
  /** To the island (the adventure is over for today, or there is none). */
  onDone: () => void;
  onWindDown: (reason: WindDownReason) => void;
}) {
  const { store, content, audio } = useAppServices();
  const { session, controller } = useSession();
  const raise = useRaise();
  const leaveForWindDown = useWindDownAfter(onWindDown);
  const [view, setView] = useState<View>({ kind: 'loading' });
  const runner = useRef<PlacementRunner | null>(null);
  const [probeNo, setProbeNo] = useState(0);

  /** Leaves to the island, or to the sunset when the session wound down meanwhile. */
  const leave = useCallback(() => {
    if (!leaveForWindDown()) onDone();
  }, [leaveForWindDown, onDone]);

  const startRunner = useCallback(
    async (run: PlacementRun) => {
      if (!session) throw new Error('placement: no session');
      const engine = await import('@number-island/engine');
      const ctx = childContext(child, await store.childSettings(child.id));
      runner.current = createPlacementRunner(
        {
          engine,
          store,
          graph: content.store.graph,
          child: ctx,
          hosts: pierPlayable,
          session: {
            sessionId: session.sessionId,
            recordMath: (ms) => controller.recordMath(ms),
            recordItem: () => controller.recordItem(),
          },
        },
        run,
      );
      setProbeNo((n) => n + 1);
      setView({ kind: 'probe' });
    },
    [child, store, content, session, controller],
  );

  // What today holds, from the log.
  // biome-ignore lint/correctness/useExhaustiveDependencies: read once, when the screen opens
  useEffect(() => {
    let alive = true;
    void (async () => {
      const engine = await import('@number-island/engine');
      const ctx = childContext(child, await store.childSettings(child.id));
      const events = await store.events();
      const now = store.now();
      const adventure = adventureState(engine, {
        events,
        graph: content.store.graph,
        child: ctx,
        newId: crypto.randomUUID(),
        restedDay: restedDay(child.id),
        now,
      });
      if (!alive) return;
      switch (adventure.status) {
        case 'done':
        case 'rested':
          onDone();
          return;
        case 'finish':
          // Every mini-session is used: the placement stops on its budget.
          if (adventure.run) {
            await store.append('placement.completed', engine.completePlacement(adventure.run), {
              childId: child.id,
            });
          }
          if (alive) onDone();
          return;
        case 'invite':
          if (inviteShownOn(child.id) === localDay(now)) {
            onDone();
            return;
          }
          markInviteShown(child.id, localDay(now));
          setView({ kind: 'invite', adventure });
          return;
        case 'play':
          if (adventure.run) await startRunner(adventure.run);
          return;
      }
    })().catch(raise);
    return () => {
      alive = false;
    };
  }, []);

  /** After an answer: the next box, or the end of today's boxes. */
  const afterAnswer = useCallback(
    (run: PlacementRun) => {
      if (leaveForWindDown()) return;
      if (runner.current?.current()) {
        setProbeNo((n) => n + 1);
        return;
      }
      if (run.session.ended === 'frustration') markRested(child.id, run.placementId, localDay(store.now()));
      setView({ kind: run.done !== null ? 'done' : 'rest' });
    },
    [child.id, leaveForWindDown, store],
  );

  if (view.kind === 'loading') return null;
  if (view.kind === 'invite') {
    const run = view.adventure.run;
    return (
      <StoryScreen
        testId="placement-invite"
        line="ui.placement.invite"
        follow="ui.placement.invite.skip"
        picture={<CargoPile sorted={false} size={180} />}
        button={{ label: 'ui.placement.start', onPress: () => run && void startRunner(run).catch(raise) }}
        onHome={leave}
      />
    );
  }
  if (view.kind === 'rest' || view.kind === 'done') {
    const rest = view.kind === 'rest';
    return (
      <StoryScreen
        testId={rest ? 'placement-rest' : 'placement-done'}
        line={rest ? 'ui.placement.rest' : 'ui.placement.done'}
        picture={
          <div className="relative">
            {rest && (
              <span className="absolute -top-14 -right-10">
                <FeltMoon size={64} />
              </span>
            )}
            <CargoPile sorted size={180} />
          </div>
        }
        button={{ label: 'ui.placement.to-island', onPress: leave }}
        onHome={leave}
        mood="cheer"
      />
    );
  }
  const active = runner.current;
  if (!active) return null;
  return (
    <ProbeView
      key={probeNo}
      runner={active}
      audio={audio}
      onLeave={leave}
      onAnswered={afterAnswer}
      onError={raise}
    />
  );
}

/** One probe on the pier's screen. Remounted for every probe (`key`). */
function ProbeView({
  runner,
  audio,
  onLeave,
  onAnswered,
  onError,
}: {
  runner: PlacementRunner;
  audio: ReturnType<typeof useAppServices>['audio'];
  onLeave: () => void;
  onAnswered: (run: PlacementRun) => void;
  onError: (e: unknown) => void;
}) {
  const { say } = useSpeech();
  const probe = runner.current();
  const run = runner.run();
  const [phase, setPhase] = useState<'prompt' | 'answer' | 'checking'>('prompt');
  const [cheer, setCheer] = useState(false);
  const busy = useRef(false);
  const left = useRef(false);
  const trace = useRef<InteractionEvent[]>([]);
  const clock = useRef(createVisibleClock());
  const time = useRef(createAnswerTime(() => clock.current.now()));
  const idle = useRef<IdleWatch | null>(null);

  useEffect(() => {
    const c = clock.current;
    const watch = createIdleWatch({
      now: () => c.now(),
      schedule: (fn, ms) => {
        const id = setTimeout(fn, ms);
        return () => clearTimeout(id);
      },
      onIdle: () => runner.idle(),
    });
    idle.current = watch;
    return () => {
      left.current = true;
      watch.stop();
      c.dispose();
    };
  }, [runner]);

  // The prompt is spoken first; the answer time starts when it is over (04 §2.3).
  useEffect(() => {
    if (!probe) return;
    let alive = true;
    const open = () => {
      if (!alive) return;
      time.current.start();
      idle.current?.start();
      setPhase('answer');
    };
    tellItem(audio, probe.item, () => !alive || left.current).then((ok) => ok && open(), open);
    return () => {
      alive = false;
    };
  }, [probe, audio]);

  const answer = useCallback(
    (r: ResponseValue) => {
      if (busy.current || phase !== 'answer') return;
      busy.current = true;
      idle.current?.stop();
      setPhase('checking');
      const latencyMs = time.current.elapsed();
      const skipped = r.kind === 'skip';
      if (skipped) say('ui.placement.skip.kind');
      runner.answer(r, { latencyMs }).then((next) => {
        if (left.current) return;
        // The same thanks and cheer for every answer (05 §10: celebrated the same way).
        if (!skipped) say(THANKS[(next.items - 1) % THANKS.length] as NarrationKey);
        setCheer(true);
        setTimeout(() => {
          if (!left.current) onAnswered(next);
        }, CHEER_MS);
      }, onError);
    },
    [phase, runner, say, onAnswered, onError],
  );

  if (!probe) return null;
  return (
    <PlayItemScreen
      item={probe.item}
      tier={probe.item.tier}
      itemKey={`${run.placementId}:${run.items}`}
      phase={phase}
      cue={null}
      cheer={cheer}
      progress={{ done: run.session.items, total: run.budget.perSession }}
      bottom={<CargoRow done={run.session.items} total={run.budget.perSession} />}
      action={
        <IconButton
          label="ui.placement.skip"
          icon={<icons.SproutIcon tone="navy" />}
          tone="wood"
          speak="never"
          disabled={phase !== 'answer'}
          onPress={() => answer({ kind: 'skip' })}
        />
      }
      onLeave={() => {
        left.current = true;
        onLeave();
      }}
      onNext={() => {}}
      onResponse={answer}
      onInteract={(e) => {
        trace.current.push(e);
        idle.current?.touch();
      }}
    />
  );
}

const THANKS = ['ui.placement.thanks.1', 'ui.placement.thanks.2', 'ui.placement.thanks.3'] as const;

/** The invitation and the ends of a mini-session: the guide, the boxes, one big button. */
function StoryScreen({
  testId,
  line,
  follow,
  picture,
  button,
  onHome,
  mood = 'talk',
}: {
  testId: string;
  line: NarrationKey;
  /** A second line said after the first (the invitation: how to say "not yet"). */
  follow?: NarrationKey;
  picture: React.ReactNode;
  button: { label: NarrationKey; onPress: () => void };
  onHome: () => void;
  mood?: 'talk' | 'cheer';
}) {
  const { audio } = useAppServices();
  const guide = useGuide();
  const tell = useCallback(() => {
    void (async () => {
      await audio.say(line).catch(() => {});
      if (follow) await audio.say(follow).catch(() => {});
    })();
  }, [audio, line, follow]);
  useEffect(() => tell(), [tell]);
  return (
    <PlayFrame testId={testId} shore="full" top={<HomeButton onPress={onHome} />}>
      <div className="flex h-full items-center justify-center gap-10">
        <Guide guide={guide} mood={mood} height={250} bob />
        <div className="flex flex-col items-center gap-6">
          <div className="flex items-center gap-4">
            <SpeechBubble say={line} tail="left" tone="sun" showText />
            <ReplayButton onPress={tell} />
          </div>
          {picture}
          <BigButton
            label={button.label}
            icon={<icons.ArrowIcon tone="light" />}
            tone="leaf"
            showLabel
            onPress={button.onPress}
          />
        </div>
      </div>
    </PlayFrame>
  );
}
