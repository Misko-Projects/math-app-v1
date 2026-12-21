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

import type { ChildProfile, NarrationKey, ResponseValue } from '@number-island/shared';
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
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import type { WindDownReason } from '@/app/session/SessionController';
import { useSession } from '@/app/session/SessionProvider';
import { HammerIcon } from '@/island/building/BuildIcons';
import { useWindDownAfter } from '@/island/useWindDownAfter';
import { createAnswerTime } from '@/runner/answerTime';
import { childContext } from '@/runner/childContext';
import { createIdleWatch, type IdleWatch } from '@/runner/idleWatch';
import {
  createPlacementRunner,
  DayChanged,
  type PlacementRunner,
  ProbeAnsweredElsewhere,
} from '@/runner/PlacementRunner';
import { useRaise } from '@/runner/useRequestRunner';
import { createVisibleClock, type VisibleClock } from '@/runner/visibleClock';
import { Beads, PlayFrame, PlayItemScreen } from '@/workshops/play/PlayScreen';
import { tellItem } from '@/workshops/play/tellItem';
import { pierPlayable } from '@/workshops/practice-pier/pierRequest';
import {
  type Adventure,
  adventureState,
  localDay,
  type PlacementRun,
  probeAnswered,
} from './adventure';
import { CargoBox, CargoPile, CargoRow, FeltMoon, FeltSailboat } from './CargoArt';
import { inviteShownOn, markInviteShown, markRested, restedDay } from './deviceNotes';
import { openProbe, remindAfterPrompt, tellStory } from './tellStory';

/**
 * The beat between two boxes (look check 2): the guide cheers beside the box getting its bow, the
 * same for every answer and for "I haven't learned this". Then the next box opens into its
 * question. At most 900 ms.
 */
export const BEAT_MS = 800;

type View =
  | { kind: 'loading' }
  | { kind: 'invite'; adventure: Adventure }
  | { kind: 'probe' }
  | { kind: 'rest' }
  | { kind: 'done' };

export default function PlacementScreen({
  child,
  onDone,
  onHome,
  onWindDown,
  next = 'island',
}: {
  child: ChildProfile;
  /** To the island (the adventure is over for today, or there is none). */
  onDone: () => void;
  /** Home was tapped: the island as usual (default `onDone`). */
  onHome?: () => void;
  onWindDown: (reason: WindDownReason) => void;
  /** What the end of today's boxes leads to: the island, or the first build (05 §10 step 5). */
  next?: 'island' | 'build';
}) {
  const { store, content, audio } = useAppServices();
  const { session, controller } = useSession();
  const raise = useRaise();
  const leaveForWindDown = useWindDownAfter(onWindDown);
  const [view, setView] = useState<View>({ kind: 'loading' });
  const runner = useRef<PlacementRunner | null>(null);
  const [probeNo, setProbeNo] = useState(0);
  /** The local day the open mini-session belongs to. */
  const runnerDay = useRef('');

  /** Leaves to the island, or to the sunset when the session wound down meanwhile. */
  const leave = useCallback(() => {
    if (!leaveForWindDown()) onDone();
  }, [leaveForWindDown, onDone]);
  /** Home: to the island as usual, or to the sunset when the session wound down meanwhile. */
  const home = useCallback(() => {
    if (!leaveForWindDown()) (onHome ?? onDone)();
  }, [leaveForWindDown, onHome, onDone]);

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
          // Read inside the write's own transaction: two tabs cannot both answer one box.
          answered: async (placementId, seed) =>
            probeAnswered(
              await store.db.events.where('type').equals('placement.probe').toArray(),
              placementId,
              seed,
            ),
          dayOf: localDay,
          // Noted at once, before the beat: a reload during it must not lose a frustration stop.
          onStop: (stopped) => {
            if (stopped.session.ended === 'frustration' && stopped.done === null)
              markRested(child.id, stopped.placementId, localDay(store.now()));
          },
          session: {
            sessionId: session.sessionId,
            recordMath: (ms) => controller.recordMath(ms),
            recordItem: () => controller.recordItem(),
          },
        },
        run,
      );
      runnerDay.current = localDay(store.now());
      setProbeNo((n) => n + 1);
      setView({ kind: 'probe' });
    },
    [child, store, content, session, controller],
  );

  // What today holds, from the log: when the screen opens, after a day changed under an open
  // mini-session, and when another tablet answered the box on screen.
  const load = useCallback(
    async (alive: () => boolean) => {
      runner.current = null;
      const engine = await import('@number-island/engine');
      const ctx = childContext(child, await store.childSettings(child.id));
      const events = await store.events();
      const now = store.now();
      const adventure = adventureState(engine, {
        events,
        graph: content.store.graph,
        child: ctx,
        restedDay: restedDay(child.id),
        now,
      });
      if (!alive()) return;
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
          if (alive()) onDone();
          return;
        case 'invite': {
          // The note names this adventure: a reset's new one is invited the same day (#23).
          const placementId = adventure.run?.placementId ?? '';
          if (inviteShownOn(child.id, placementId) === localDay(now)) {
            onDone();
            return;
          }
          markInviteShown(child.id, placementId, localDay(now));
          setView({ kind: 'invite', adventure });
          return;
        }
        case 'play':
          if (adventure.run) await startRunner(adventure.run);
          return;
      }
    },
    [child, store, content, onDone, startRunner],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: read once, when the screen opens
  useEffect(() => {
    let alive = true;
    load(() => alive).catch(raise);
    return () => {
      alive = false;
    };
  }, []);

  /** The log moved under the screen (another tablet, or a new day): start again from it. */
  const reload = useCallback(() => {
    setView({ kind: 'loading' });
    load(() => true).catch(raise);
  }, [load, raise]);

  /** After an answer: the next box, or the end of today's boxes. */
  const afterAnswer = useCallback(
    (run: PlacementRun) => {
      if (leaveForWindDown()) return;
      if (runner.current?.current()) {
        // A mini-session is a local day: past midnight, the log decides what today holds.
        if (localDay(store.now()) !== runnerDay.current) {
          reload();
          return;
        }
        setProbeNo((n) => n + 1);
        return;
      }
      setView({ kind: run.done !== null ? 'done' : 'rest' });
    },
    [leaveForWindDown, store, reload],
  );

  if (view.kind === 'loading') return null;
  if (view.kind === 'invite') {
    const run = view.adventure.run;
    return (
      <StoryScreen
        testId="placement-invite"
        line="ui.placement.invite"
        follow="ui.placement.invite.skip"
        boxes="waiting"
        button={{
          label: 'ui.placement.start',
          onPress: () => run && void startRunner(run).catch(raise),
        }}
        onHome={home}
      />
    );
  }
  if (view.kind === 'rest' || view.kind === 'done') {
    const rest = view.kind === 'rest';
    return (
      <StoryScreen
        testId={rest ? 'placement-rest' : 'placement-done'}
        line={rest ? 'ui.placement.rest' : 'ui.placement.done'}
        boxes="sorted"
        night={rest}
        button={
          next === 'build'
            ? { label: 'ui.firstrun.build-go', onPress: leave, icon: <HammerIcon size={44} /> }
            : { label: 'ui.placement.to-island', onPress: leave }
        }
        onHome={home}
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
      onLeave={home}
      onAnswered={afterAnswer}
      onError={(e) =>
        e instanceof ProbeAnsweredElsewhere || e instanceof DayChanged ? reload() : raise(e)
      }
    />
  );
}

/** One probe on the pier's screen. Remounted for every probe (`key`). */
export function ProbeView({
  runner,
  audio,
  onLeave,
  onAnswered,
  onError,
  boxes = true,
}: {
  /** The adventure's boxes (the box row, a box in the beat); a strand's mini-placement has none. */
  boxes?: boolean;
  runner: PlacementRunner;
  audio: ReturnType<typeof useAppServices>['audio'];
  onLeave: () => void;
  onAnswered: (run: PlacementRun) => void;
  onError: (e: unknown) => void;
}) {
  const { say } = useSpeech();
  // This view's probe and the run it belongs to, as of its mount: the runner moves on to the next
  // probe as soon as an answer is written, while this view still shows the cheer.
  const [{ probe, run }] = useState(() => ({ probe: runner.current(), run: runner.run() }));
  const [sorted, setSorted] = useState(run.session.items);
  const [phase, setPhase] = useState<'prompt' | 'answer' | 'checking'>('prompt');
  const [beat, setBeat] = useState(false);
  const busy = useRef(false);
  const left = useRef(false);
  // Latency counts visible time only (04 §2.3), as in a lesson. The clock is made by the effect
  // that disposes it, so a remount (React's development StrictMode) gets a working one.
  const clock = useRef<VisibleClock | null>(null);
  const [time] = useState(() => createAnswerTime(() => clock.current?.now() ?? 0));
  /** When the probe on screen started (its prompt), on the visible clock: its math span (04 §7a). */
  const spanFrom = useRef(0);
  const idle = useRef<IdleWatch | null>(null);

  useEffect(() => {
    left.current = false;
    const c = createVisibleClock();
    clock.current = c;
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
      if (clock.current === c) clock.current = null;
    };
  }, [runner]);

  // The prompt (and a story's lines) is told first; the answer time starts when it is over
  // (04 §2.3). The first box of a set then says what the sprout key is for, after the whole telling;
  // from then on, each time the child hears the prompt again from the bubble, the same line follows.
  useEffect(() => {
    if (!probe) return;
    let alive = true;
    let unsubscribe = () => {};
    spanFrom.current = clock.current?.now() ?? 0;
    const gone = () => !alive || left.current;
    void (async () => {
      const open = await openProbe(
        audio,
        () => tellItem(audio, probe.item, gone),
        run.session.items === 0,
        gone,
      );
      if (!open) return;
      unsubscribe = remindAfterPrompt(audio, probe.item.prompt.narration, gone);
      time.start();
      idle.current?.start();
      setPhase('answer');
    })();
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [probe, audio, time, run.session.items]);

  const answer = useCallback(
    (r: ResponseValue) => {
      if (busy.current || phase !== 'answer') return;
      busy.current = true;
      idle.current?.stop();
      setPhase('checking');
      const latencyMs = time.elapsed();
      const skipped = r.kind === 'skip';
      if (skipped) say('ui.placement.skip.kind');
      // The probe's span: from its prompt to the end of the thanks beat (04 §7a, #34).
      const itemMs = (clock.current?.now() ?? 0) - spanFrom.current + BEAT_MS;
      runner.answer(r, { latencyMs, itemMs }).then((next) => {
        if (left.current) return;
        setSorted(next.session.items);
        // The same thanks and cheer for every answer (05 §10: celebrated the same way).
        if (!skipped) say(THANKS[(next.items - 1) % THANKS.length] as NarrationKey);
        setBeat(true);
        setTimeout(() => {
          if (!left.current) onAnswered(next);
        }, BEAT_MS);
      }, onError);
    },
    [phase, runner, say, onAnswered, onError, time],
  );

  if (!probe) return null;
  const leave = () => {
    left.current = true;
    onLeave();
  };
  // A strand's mini-placement (no boxes) ends when its runner has nothing left to ask, often after
  // one to three items (04 §5): its beads promise no count, only the answered ones and the one on
  // screen (#35). The adventure's box row counts its session's real budget, as before.
  const total = (open: number) => (boxes ? run.budget.perSession : sorted + open);
  if (beat) {
    return <SortBeat sorted={sorted} total={total(0)} boxes={boxes} />;
  }
  return (
    // Which probe this is (its template and seed, as an attempt records them): tests regenerate
    // the item from them. The answer itself is never on the page.
    <div
      className="contents"
      data-testid="placement-probe"
      data-template={probe.item.templateId}
      data-seed={probe.item.seed}
      data-skill={probe.item.skillId}
    >
      <PlayItemScreen
        item={probe.item}
        tier={probe.item.tier}
        itemKey={`${run.placementId}:${run.items}`}
        phase={phase}
        cue={null}
        progress={{ done: sorted, total: total(1), open: !boxes }}
        {...(boxes ? { bottom: <CargoRow done={sorted} total={run.budget.perSession} /> } : {})}
        action={
          <IconButton
            label="ui.placement.skip"
            icon={<icons.SproutIcon tone="navy" />}
            tone="wood"
            speak="never"
            caption={false}
            data={{ 'data-placement-skip': 'true' }}
            disabled={phase !== 'answer'}
            onPress={() => answer({ kind: 'skip' })}
          />
        }
        onLeave={leave}
        onNext={() => {}}
        // Only the placeholder sends a skip from here (the sprout key has its own handler): a box
        // whose widget did not open says nothing about the child, so nothing is written (02 §5.6).
        onResponse={(r) => (r.kind === 'skip' ? leave() : answer(r))}
        onInteract={() => idle.current?.touch()}
      />
    </div>
  );
}

const THANKS = ['ui.placement.thanks.1', 'ui.placement.thanks.2', 'ui.placement.thanks.3'] as const;

/** The drawn height of the guide on a story screen: about 40 % of the screen's height. */
function useGuideHeight(): number {
  const [h, setH] = useState(() => window.innerHeight);
  useEffect(() => {
    const on = () => setH(window.innerHeight);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return Math.round(Math.min(340, Math.max(220, h * 0.42)));
}

/**
 * The beat between two boxes: in the stage, the guide cheering at about the end screen's size
 * beside the box that gets its bow; no controls on screen, so nothing is covered. Reduced motion:
 * the same picture, still.
 */
function SortBeat({ sorted, total, boxes }: { sorted: number; total: number; boxes: boolean }) {
  const guide = useGuide();
  const height = useGuideHeight();
  return (
    <PlayFrame
      testId="placement-beat"
      top={<div className="min-h-24" />}
      bottom={
        boxes ? (
          <CargoRow done={sorted} total={total} />
        ) : (
          <Beads done={sorted} total={total} open />
        )
      }
    >
      <div aria-hidden="true" className="flex h-full items-center justify-center gap-10">
        <span className="motion-safe:animate-[ni-beat-rise_220ms_ease-out_both]">
          <Guide guide={guide} mood="cheer" height={height} />
        </span>
        {boxes && <CargoBox state="sorted" size={Math.round(height * 0.5)} tying />}
      </div>
    </PlayFrame>
  );
}

/** The ground's share of the card's height: a band of sea over the sand, along the bottom. */
const GROUND = 0.4;
/** The sea's share of the ground (the sand is the rest). */
const SEA = 0.38;

/**
 * The beach as the ground of the whole card (look check 3): sand edge to edge inside the card's
 * stitch along the bottom, a band of sea above it with a soft wavy felt edge, and the boat that
 * left the boxes on the water. Decorative; the controls stand above it, never on it.
 */
function Ground() {
  return (
    <div
      aria-hidden="true"
      data-testid="placement-ground"
      className="pointer-events-none absolute overflow-hidden"
      style={{
        left: 'calc(var(--stitch-inset) + 4px)',
        right: 'calc(var(--stitch-inset) + 4px)',
        bottom: 'calc(var(--stitch-inset) + 4px)',
        height: `${GROUND * 100}%`,
        borderBottomLeftRadius: 'calc(var(--radius-card) - var(--stitch-inset) - 7px)',
        borderBottomRightRadius: 'calc(var(--radius-card) - var(--stitch-inset) - 7px)',
      }}
    >
      <svg
        viewBox="0 0 1000 100"
        preserveAspectRatio="none"
        width="100%"
        height="100%"
        focusable="false"
        aria-hidden="true"
        style={{ display: 'block' }}
      >
        <path
          d="M0 6 Q 62 0 125 6 T 250 6 T 375 6 T 500 6 T 625 6 T 750 6 T 875 6 T 1000 6 V100 H0 Z"
          fill="var(--color-sea)"
        />
        <path
          d="M0 14 Q 62 9 125 14 T 250 14 T 375 14 T 500 14 T 625 14 T 750 14 T 875 14 T 1000 14"
          fill="none"
          stroke="var(--color-paper)"
          strokeWidth="1.2"
          strokeDasharray="6 5"
          opacity="0.6"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={`M0 ${SEA * 100} Q 50 ${SEA * 100 - 4} 100 ${SEA * 100} T 200 ${SEA * 100} T 300 ${SEA * 100} T 400 ${SEA * 100} T 500 ${SEA * 100} T 600 ${SEA * 100} T 700 ${SEA * 100} T 800 ${SEA * 100} T 900 ${SEA * 100} T 1000 ${SEA * 100} V100 H0 Z`}
          fill="var(--color-sand)"
        />
        <path
          d={`M0 ${SEA * 100 + 5} Q 50 ${SEA * 100 + 1} 100 ${SEA * 100 + 5} T 200 ${SEA * 100 + 5} T 300 ${SEA * 100 + 5} T 400 ${SEA * 100 + 5} T 500 ${SEA * 100 + 5} T 600 ${SEA * 100 + 5} T 700 ${SEA * 100 + 5} T 800 ${SEA * 100 + 5} T 900 ${SEA * 100 + 5} T 1000 ${SEA * 100 + 5}`}
          fill="none"
          stroke="var(--color-sand-deep)"
          strokeWidth="1.5"
          strokeDasharray="6 5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

/** The invitation and the ends of a mini-session: the guide and the boxes on the beach, one big button. */
function StoryScreen({
  testId,
  line,
  follow,
  boxes,
  night = false,
  button,
  onHome,
  mood = 'talk',
}: {
  testId: string;
  line: NarrationKey;
  /** A second line said after the first (the invitation: what the sprout key is for). */
  follow?: NarrationKey;
  boxes: 'waiting' | 'sorted';
  /** "More boxes tomorrow": the moon in the sky, no sun. */
  night?: boolean;
  button: { label: NarrationKey; onPress: () => void; icon?: ReactNode };
  onHome: () => void;
  mood?: 'talk' | 'cheer';
}) {
  const { audio } = useAppServices();
  const guide = useGuide();
  const height = useGuideHeight();
  // The lines in order; a line cut off (the child tapped on, the next screen spoke) ends the
  // telling, and nothing is said once the screen has gone (it would talk over the first box).
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);
  const tell = useCallback(() => {
    void tellStory(audio, follow ? [line, follow] : [line], () => gone.current);
  }, [audio, line, follow]);
  useEffect(() => tell(), [tell]);
  // The guide's width at this height (felt guides are about 0.8 as wide as tall): the controls
  // start to its right.
  const guideRoom = Math.round(height * 0.82);
  // The screen came by itself (after the island's welcome, at the end of today's boxes): the
  // keyboard's focus moves to its one big button.
  const controls = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The big button is the last control of the column.
    const buttons = controls.current?.querySelectorAll('button');
    buttons?.[buttons.length - 1]?.focus({ preventScroll: true });
  }, []);
  return (
    <PlayFrame
      testId={testId}
      shore={night ? 'quiet' : 'full'}
      top={
        <>
          <HomeButton onPress={onHome} />
          {night && (
            <span aria-hidden="true" className="mr-8 ml-auto" data-testid="placement-moon">
              <FeltMoon size={72} />
            </span>
          )}
        </>
      }
    >
      <Ground />
      {/* The scene stands on the sand: the guide, the boxes, and the boat on the water. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute flex items-end"
        style={{
          left: 'calc(var(--stitch-inset) + 20px)',
          right: 'calc(var(--stitch-inset) + 20px)',
          bottom: `calc(${GROUND * (1 - SEA) * 50}% + var(--stitch-inset))`,
        }}
      >
        <Guide guide={guide} mood={mood} height={height} bob />
        <span className="ml-4">
          <CargoPile state={boxes} size={Math.round(height * 0.56)} />
        </span>
      </div>
      {/* The boat on the water, past the boxes: its hull on the sea, never on the sand. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute"
        data-testid="placement-boat"
        style={{
          left: `calc(var(--stitch-inset) + ${20 + guideRoom + Math.round(height * 0.56) + 56}px)`,
          bottom: `calc(${GROUND * (1 - SEA) * 100}% + var(--stitch-inset) + 6px)`,
        }}
      >
        <FeltSailboat height={Math.round(height * 0.42)} />
      </span>
      {/* The controls stand above the ground, to the guide's right: nothing on sea or sand. */}
      <div
        ref={controls}
        className="relative z-10 flex flex-col items-end gap-3"
        data-testid="placement-controls"
        style={{ paddingLeft: guideRoom }}
      >
        <div className="flex items-center gap-4">
          <SpeechBubble say={line} tail="left" tone="sun" showText />
          <ReplayButton onPress={tell} />
        </div>
        <div className="flex items-center gap-6">
          {follow && (
            // The "not yet" key itself: tapping it only says what it is for (on the probe screen
            // the same key answers "I haven't learned this").
            <IconButton
              label={follow}
              icon={<icons.SproutIcon tone="navy" />}
              tone="wood"
              speak="always"
              caption={false}
              data={{ 'data-placement-sprout': 'true' }}
            />
          )}
          <BigButton
            label={button.label}
            icon={button.icon ?? <icons.ArrowIcon tone="light" />}
            tone="leaf"
            showLabel
            onPress={button.onPress}
          />
        </div>
      </div>
    </PlayFrame>
  );
}
