// One request on screen, played task by task through the TaskRunner the app passes in (02 §5.6).
// Every workshop plays its requests with this: the Practice Pier as it is, a themed workshop with
// its `PlayScene` (what it has made in the bottom row, its parade at the end). The runner, the
// feedback flow and the lesson player are the same everywhere (05 §4 rule 5: lessons in-world).
//
// The screen (06 §2 workshop layout): Home, the prompt in a speech bubble with a replay button,
// the widget in the workshop area, a right / look-again cue beside "next", and the request's
// progress as beads. At the end a short summary, then back to the island (which plays the
// sunset when the session is winding down).
//
// One item on screen: the prompt is spoken first and, without text mode (K), the widget takes no
// input until it has finished (item ready: latency is measured from there, 04 §2.3). In text mode
// (grade 1+) the words are on screen, so the widget takes input at once and the latency runs from
// the first input or the prompt's end, whichever comes first (#34, `itemOpening`). After a wrong
// first try the same widget stays, with the child's work in it, for the second try; in text mode
// it is the child's again a beat later, while the feedback line plays on.
//
// A wrong answer (06 §6, 04 §6.4, #20 part 2): a soft knock and the cue at the widget, the
// feedback line, then a hint from the ladder (03 §5.8). A hint that drives the widget plays on a
// fresh one, in demo mode. A second wrong answer plays the worked solution the same way, step by
// step, and then "next" moves on. The lightbulb asks for the next hint at any time. After the
// easy item that follows a frustration signal, the child is offered a break.
//
// A lesson (03 §6, #20 part 3) plays in the same screen, one step at a time: the step's line is
// spoken and shown while the example's widget animates the step in demo mode, then the next step
// follows. At the end of a faded example the widget is the child's (no hand points at what to do:
// that would be the answer), a right answer moves on, and after a second unsuccessful try the demo does it (no "wrong"
// language). "Show me again" repeats the current step's line. The lesson's scaffolded items are
// ordinary items whose first hint plays before the child starts.

import type {
  AiFeedbackLine,
  HintStep,
  InteractionEvent,
  LessonStep,
  NarrationKey,
  PlannedRequest,
  ResponseValue,
  StimulusSpec,
  WidgetAction,
  WidgetConfig,
  WorkshopId,
} from '@number-island/shared';
import {
  BigButton,
  createDemoController,
  HomeButton,
  icons,
  ReplayButton,
  SpeechBubble,
  sayThrough,
  useUiPreferences,
  type WidgetDemo,
} from '@number-island/ui';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { firstProblem } from '@/island/firstProblem';
import { type AnswerTime, createAnswerTime } from '@/runner/answerTime';
import { createIdleWatch, type IdleWatch } from '@/runner/idleWatch';
import { createItemSpan, type ItemSpan } from '@/runner/itemSpan';
import { createSayAgain, type SayAgain } from '@/runner/sayAgain';
import type {
  PierItemTask,
  PierLessonStep,
  PierTaskRunner,
  RequestSummary,
} from '@/runner/TaskRunner';
import { useRaise } from '@/runner/useRequestRunner';
import { createVisibleClock, type VisibleClock } from '@/runner/visibleClock';
import type { WidgetDressing } from './dress';
import { HAND_BACK_BEAT_MS, handBack, opensAtOnce } from './itemOpening';
import {
  Beads,
  BreakOffer,
  type Cue,
  type Phase,
  PlayFrame,
  type PlayGround,
  PlayItemScreen,
  type SpokenLine,
} from './PlayScreen';
import { tellItem } from './tellItem';
import { FriendThanks, thanksLine } from './thanks';

type PierTask = PierItemTask | PierLessonStep;

/** What a themed workshop adds to the screen; the Practice Pier adds nothing. */
export interface PlayScene {
  /** The workshop on the frame (`data-workshop`). */
  workshop: WorkshopId;
  /**
   * The line said, and shown, when the request is over; or the line for how it ended (the Puzzle
   * Tower promises its piece only when the request earned it).
   */
  done: NarrationKey | ((summary: RequestSummary) => NarrationKey);
  /** The bottom row while a task is on screen: the request's beads and what it has made. */
  bottom: (
    progress: { done: number; total: number; materialEarned: number },
    moment: SceneMoment,
  ) => ReactNode;
  /** The request-complete parade (05 §4 rule 3), in the summary's middle. */
  parade: (summary: RequestSummary) => ReactNode;
  /** The workshop's ground around the mat, on every screen of the request. */
  ground?: PlayGround;
  /** What the widget and a hint's picture draw in this workshop (render-only, `./dress`). */
  dressing?: WidgetDressing;
  /** Drawn over the frame while a task is on screen (a product flying to the tray); no touch. */
  over?: (
    progress: { done: number; total: number; materialEarned: number },
    moment: SceneMoment,
  ) => ReactNode;
}

/** Where the task on screen is, for what a workshop draws around it (rule 2: feedback is seen first). */
export interface SceneMoment {
  /** The task on screen: changes when a new item or example is shown. */
  key: number | string;
  phase: Phase;
  /** The right / look-again / onward cue of the answer just given. */
  cue: Cue | null;
  /**
   * The answer that cue is for, as the checker got it, with the widget it was given in; null
   * without a cue, except after a missed lesson turn (`missed`).
   */
  given: { widget: WidgetConfig; response: ResponseValue } | null;
  /**
   * A faded example's turn was answered wrong and is offered again: no cue is on screen, but
   * `given` is that try, until the child touches the widget again.
   */
  missed?: boolean;
  /**
   * The item on screen, for the Rhythm Orchard's pacing key only (`../rhythm-orchard/pacing`):
   * nothing drawn may show its numbers. Absent during a lesson step.
   */
  item?: { skillId: string; params: Readonly<Record<string, number | string | boolean>> };
  /** What that item asks with, for Lantern Grove: which kind of thing it counts, never how many. */
  question?: { templateId: string; widget: WidgetConfig };
}

/** One request on screen. The runner is the app's (02 §5.6); `onLeave` gets what it produced. */
export function RequestPlay({
  runner,
  onLeave,
  scene,
  request,
}: {
  runner: PierTaskRunner;
  onLeave: (summary: RequestSummary) => void;
  scene?: PlayScene;
  /** The request a friend asked for: they say thank you on its summary (`./thanks`). */
  request?: Pick<PlannedRequest, 'residentId' | 'reward'>;
}) {
  const done = scene?.done ?? 'ui.pier.done';
  const lineFor = useCallback(
    (s: RequestSummary): NarrationKey => (typeof done === 'function' ? done(s) : done),
    [done],
  );
  const { audio, content } = useAppServices();
  const friend =
    request && content.store.gameData.residents.find((r) => r.id === request.residentId);
  const thanksFor = (s: RequestSummary) =>
    thanksLine(friend, scene?.workshop, s, request?.reward.decor);
  const thanksNow = useRef(thanksFor);
  thanksNow.current = thanksFor;
  const raise = useRaise();
  // Text mode (06 §5, grade 1+): the words are on screen, so the widget need not wait for a line
  // to be said (`itemOpening`). As of now, for the effects and handlers.
  const { textLabels } = useUiPreferences();
  const reads = useRef(textLabels);
  reads.current = textLabels;
  /** Counts the child's inputs on the widget: a line said meanwhile stops before its next part. */
  const touched = useRef(0);

  const [task, setTask] = useState<PierTask | null>(null);
  const [phase, showPhase] = useState<Phase>('prompt');
  // The phase as of now, for handlers: two taps can land before the next render (a double tap on
  // "next" must not skip an item).
  const phaseNow = useRef<Phase>('prompt');
  const setPhase = useCallback((p: Phase) => {
    phaseNow.current = p;
    showPhase(p);
  }, []);
  const [cue, setCue] = useState<Cue | null>(null);
  // Check stays off after a wrong try until the child changes the answer (#34): the widget's
  // "check" is disabled, and the same answer sent again (a widget's keyboard path) is dropped.
  const [checkLocked, showCheckLocked] = useState(false);
  const wrongAnswer = useRef<string | null>(null);
  // A reader's story problem is being told (06 §5): the telling stops at the first input.
  const telling = useRef(false);
  const lockCheck = useCallback((response: ResponseValue | null) => {
    wrongAnswer.current = response ? JSON.stringify(response) : null;
    showCheckLocked(response !== null);
  }, []);
  const [given, setGiven] = useState<SceneMoment['given']>(null);
  /** The task whose lesson turn was just answered wrong (no cue shows for it). */
  const [missed, setMissed] = useState<string | number | null>(null);
  const [line, setLine] = useState<SpokenLine | null>(null);
  const [picture, setPicture] = useState<StimulusSpec | null>(null);
  const [breakOffer, setBreakOffer] = useState(false);
  // A hint that drives the widget, and the worked solution, play on a fresh widget.
  const [restarts, setRestarts] = useState(0);
  const [summary, setSummary] = useState<RequestSummary | null>(null);
  // The AI helper's line (07 §2, §7): it arrived in time, and shows (`up`) once the screen's own
  // lines are over. Any action of the child's, or a tap anywhere else, dismisses it; a line that
  // never shows records nothing. `helperGen` drops a line whose answer the child has moved past.
  const [helper, setHelper] = useState<{
    line: AiFeedbackLine;
    intro: boolean;
    shown: (words: string) => void;
    ui: typeof import('@/ai/screen');
    up: boolean;
  } | null>(null);
  const [helperTalking, setHelperTalking] = useState(false);
  const [helperShowing, setHelperShowing] = useState<'intro' | 'line'>('line');
  const helperGen = useRef(0);
  const dismissHelper = useCallback(() => {
    helperGen.current += 1;
    setHelper(null);
    setHelperTalking(false);
    audio.cancelHelperLines?.();
  }, [audio]);
  // The widget's demo mode (03 §6.3). An op the widget does not animate is skipped and noted:
  // the step's line is still spoken.
  const { demo, restartWidget } = useMemo(() => {
    const base = createDemoController({
      strict: false,
      warn: (m) => recordDiagnostic('pier.demo', m),
    });
    let binds = 0;
    let waiting: (() => void)[] = [];
    const controller: WidgetDemo = {
      get ops() {
        return base.ops;
      },
      play: (action) => base.play(action),
      invite: (action) => base.invite(action),
      bind(impl) {
        const unbind = base.bind(impl);
        binds += 1;
        const ready = waiting;
        waiting = [];
        for (const resolve of ready) resolve();
        return unbind;
      },
    };
    /** Remounts the widget and resolves once the fresh one takes demo ops (never the old one). */
    const restart = (): Promise<void> => {
      const before = binds;
      setRestarts((n) => n + 1);
      return new Promise<void>((resolve) => {
        const check = () => (binds > before ? resolve() : waiting.push(check));
        check();
      });
    };
    return { demo: controller, restartWidget: restart };
  }, []);
  // What is playing now (a hint, a solution): a new item, or leaving, makes it stale.
  const playing = useRef(0);
  const answerTime = useRef<AnswerTime | null>(null);
  // Latency counts visible time only: a tablet asleep mid-item adds nothing (04 §2.3, §7).
  const clock = useRef<VisibleClock | null>(null);
  useEffect(() => {
    const c = createVisibleClock();
    clock.current = c;
    return () => {
      // Left any way (Home, the browser's back button): the item on screen still counts up to now,
      // read while this clock still runs (04 §7a).
      spanRef.current?.end();
      clock.current = null;
      c.dispose();
    };
  }, []);
  const clockNow = useCallback(() => clock.current?.now() ?? 0, []);
  answerTime.current ??= createAnswerTime(clockNow);
  const time = answerTime.current;
  const trace = useRef<InteractionEvent[]>([]);
  const runnerNow = useRef(runner);
  runnerNow.current = runner;
  // Math time (04 §7a): each item's span, from its prompt to the end of its feedback.
  const spanRef = useRef<ItemSpan | null>(null);
  spanRef.current ??= createItemSpan({
    now: clockNow,
    record: (ms) => runnerNow.current.itemTime(ms),
    schedule: (fn, ms) => {
      const id = setTimeout(fn, ms);
      return () => clearTimeout(id);
    },
  });
  const span = spanRef.current;
  // The long-idle signal (04 §6.4 rule 4): 45 s of visible time without a touch while answering.
  const idle = useRef<IdleWatch | null>(null);
  useEffect(() => {
    const watch = createIdleWatch({
      now: clockNow,
      schedule: (fn, ms) => {
        const id = setTimeout(fn, ms);
        return () => clearTimeout(id);
      },
      onIdle: () => runnerNow.current.idle(),
    });
    idle.current = watch;
    return () => {
      idle.current = null;
      watch.stop();
    };
  }, [clockNow]);
  useEffect(() => {
    if (phase === 'answer' && !picture) idle.current?.start();
    else idle.current?.stop();
  }, [phase, picture]);

  // The request's first task. With none (nothing left to play), the summary comes at once.
  useEffect(() => {
    let alive = true;
    const first = runner.current() as PierTask | null;
    if (first) setTask(first);
    if (!first) void runner.finish().then((s) => alive && setSummary(s), raise);
    return () => {
      alive = false;
    };
  }, [runner, raise]);

  // A new item: speak the prompt, then the item is ready.
  const item = task?.kind === 'item' ? task.item : null;
  const step = task?.kind === 'lesson-step' ? task : null;
  const taskNow = useRef<PierTask | null>(null);
  taskNow.current = task;
  // One widget instance per presented item: it stays mounted through the second try and the
  // feedback, with the child's work in it, and a new item (even the same one again) remounts.
  const presented = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new item is what advances the key
  const itemNo = useMemo(() => {
    presented.current += 1;
    return presented.current;
  }, [item]);
  const itemKey = step ? `lesson:${step._widgetKey}:${restarts}` : `${itemNo}:${restarts}`;
  // The hint player as of this render, for the effect that starts an item.
  const nudge = useRef<(rung: HintStep) => void>(() => {});
  useEffect(() => {
    if (!item) return;
    let alive = true;
    playing.current += 1;
    span.start();
    trace.current = [];
    setCue(null);
    setLine(null);
    setPicture(null);
    lockCheck(null);
    setPhase('prompt');
    const ready = () => {
      if (!alive) return;
      // A scaffolded lesson item: the ladder opens before the child starts (03 §6.2).
      const now = taskNow.current;
      const opening = now?.kind === 'item' ? now._nudge : undefined;
      if (opening) {
        nudge.current(opening);
        return;
      }
      time.start();
      setPhase('answer');
    };
    const gone = () => !alive || left.current;
    const now = taskNow.current;
    const scaffolded = now?.kind === 'item' && Boolean(now._nudge);
    if (opensAtOnce({ textLabels: reads.current, scaffolded })) {
      // A reader may start at once (#34): the prompt plays on while the child works, a story stops
      // at the child's first input (the widget's own read-aloud takes over), and the answer time
      // runs from the first input or the end of the telling, whichever comes first.
      const begun = touched.current;
      const opening = playing.current;
      time.arm('start');
      setPhase('answer');
      // The telling's end runs the clock only while nothing has taken over since: a hint the child
      // asks for cuts the prompt short, and its own line's end runs the clock (02 §5.6 "Latency").
      const takenOver = () => playing.current !== opening;
      telling.current = item.widget.format === 'story-problem';
      const done = () => {
        // A telling of an item that is gone must not end the next item's.
        if (!gone()) telling.current = false;
        if (!gone() && !takenOver()) time.go();
      };
      // A story's next line starts only while the child has neither started nor asked for a hint,
      // and while the first input has not stopped the telling (a press, before any traced move).
      tellItem(
        audio,
        item,
        () => gone() || !telling.current || touched.current !== begun || takenOver(),
      ).then(done, done);
      return () => {
        alive = false;
        telling.current = false;
        playing.current += 1;
      };
    }
    // The prompt, and a story problem's story with it: the answer time starts when the telling
    // is over (`tellItem`), and never for an item the child has left.
    tellItem(audio, item, gone).then((open) => {
      if (open) ready();
    }, ready);
    return () => {
      alive = false;
      playing.current += 1;
    };
  }, [item, audio, setPhase, time, span, lockCheck]);

  /** Speaks a line with its words in the bubble; resolves when it has been said. */
  const sayLine = useCallback(
    async (key: NarrationKey | undefined, vars?: Record<string, string | number>) => {
      if (!key) return;
      setLine({ say: key, vars });
      await audio.say(key, vars).catch(() => {});
    },
    [audio],
  );

  const act = useCallback(
    (action: WidgetAction) => demo.play(action).catch((e) => recordDiagnostic('pier.demo', e)),
    [demo],
  );

  /**
   * Plays one rung of the hint ladder (03 §5.8), then hands the item back to the child. After a
   * wrong answer `feedback` holds the line to say first and the runner's `shown`, called when
   * the rung itself starts; a rung the child asked for mid-try has neither, and the try's
   * answering time runs on after it.
   */
  const playHint = async (
    step: HintStep,
    feedback?: { say: NarrationKey | undefined; shown: () => void },
    /** The rung opens the try (a scaffolded lesson item): its answering time starts after it. */
    opening = false,
  ) => {
    playing.current += 1;
    const mine = playing.current;
    const stale = () => playing.current !== mine;
    setPhase('hint');
    setPicture(null);
    const back = handBack(step, { textLabels: reads.current, opening });
    if (back.early) {
      // Text mode (#34): the item is the child's again a beat after a wrong try, while the feedback
      // line is still being said. A rung that drives the widget plays its demonstration first (on
      // a fresh widget, during the feedback line), so the child's work never replaces it half-way.
      // The rung's words go in the bubble then; its line follows the feedback line, and the replay
      // rung's prompt follows unless the child has started meanwhile. The answer time runs from
      // the first input or the end of those lines.
      const heard = feedback ? sayLine(feedback.say) : Promise.resolve();
      const beat = feedback
        ? new Promise<void>((r) => setTimeout(r, HAND_BACK_BEAT_MS))
        : Promise.resolve();
      // The rung counts as shown (`hint.used`) once the child can see it: its demonstration
      // starting on the fresh widget, or its words reaching the bubble. A child who leaves before
      // (in the beat, or while the widget is rebuilt) has seen neither.
      if (back.demo.length > 0) {
        await restartWidget();
        if (stale()) return;
        feedback?.shown();
        for (const action of back.demo) {
          await act(action);
          if (stale()) return;
        }
      }
      await beat;
      if (stale()) return;
      if (back.demo.length === 0) feedback?.shown();
      const begun = touched.current;
      if (step.overlay && step.overlay.kind !== 'none') setPicture(step.overlay);
      setLine({ say: step.say, vars: step.vars });
      time.arm(feedback ? 'start' : 'resume');
      setPhase('answer');
      void (async () => {
        await heard;
        if (stale()) return;
        // The words are in the bubble already; say them, unless the child has answered again.
        if (step.say && phaseNow.current === 'answer') {
          await audio.say(step.say, step.vars).catch(() => {});
        }
        if (back.replayPrompt && item && !stale() && touched.current === begun) {
          await sayLine(item.prompt.narration, item.prompt.vars);
        }
        if (!stale()) time.go();
      })();
      return;
    }
    if (feedback) {
      await sayLine(feedback.say);
      if (stale()) return;
      feedback.shown();
    }
    const actions = back.demo;
    // The widget's part of a hint plays on a fresh widget, not on top of the child's work.
    const fresh = actions.length > 0 ? restartWidget() : null;
    await sayLine(step.say, step.vars);
    await fresh;
    if (stale()) return;
    if (item && step.actions?.some((a) => a.op === 'replay-prompt')) {
      await sayLine(item.prompt.narration, item.prompt.vars);
      if (stale()) return;
    }
    for (const action of actions) {
      await act(action);
      if (stale()) return;
    }
    if (step.overlay && step.overlay.kind !== 'none') setPicture(step.overlay);
    // The hint's words stay in the bubble until the next answer: a child who reads can read them
    // again, and tapping the bubble says them again.
    setLine({ say: step.say, vars: step.vars });
    if (feedback || opening) time.start();
    else time.resume();
    setPhase('answer');
  };
  nudge.current = (rung) => void playHint(rung, undefined, true);

  /** Plays the worked solution (level 5): each step's line with its action, on a fresh widget. */
  const playSolution = async (
    steps: LessonStep[],
    feedback: { say: NarrationKey | undefined; shown: () => void },
  ) => {
    playing.current += 1;
    const mine = playing.current;
    const stale = () => playing.current !== mine;
    setPhase('hint');
    setPicture(null);
    await sayLine(feedback.say);
    if (stale()) return;
    feedback.shown();
    await restartWidget();
    if (stale()) return;
    for (const step of steps) {
      await Promise.all([sayLine(step.say, step.vars), step.action ? act(step.action) : null]);
      if (stale()) return;
    }
    setLine(null);
    setPhase('feedback');
    span.endAfter(Promise.resolve());
  };

  // Leaving another way than Home (the browser's back button) still completes the request: the
  // runner's owner finishes it (`useRequestRunner`). Here, what is playing just goes stale.
  const mounted = useRef(false);
  /** Home was pressed: the request is being finished and the screen is on its way out. */
  const left = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Left any way (Home, the browser's back button): the helper's words stop with the screen.
      helperGen.current += 1;
      audio.cancelHelperLines?.();
      // A line still waiting (the next item's prompt behind the praise) never starts once the
      // screen is gone; a feedback line already sounding ends on its own (06 §5).
      audio.cancelSpeech?.({ keepFeedback: true });
    };
  }, [audio]);

  const show = (r: PierTaskRunner, upcoming: PierTask | null) => {
    if (upcoming) setTask(upcoming);
    else end(r);
  };

  /** The lines of the child's turn, then the widget is theirs with the part to do invited. */
  const giveTurn = async (turn: PierLessonStep, stale: () => boolean) => {
    setPhase('lesson');
    again.reset();
    for (const s of turn._turnLines) {
      await sayLine(s.say, s.vars);
      await again.drain(hear, stale);
      if (stale()) return;
    }
    setLine({ say: turn.narration, vars: turn.vars });
    // No hand on the child's turn: a widget's invitation points at the exact target, which for
    // the last step is the answer itself. The hand is the demo's.
    time.start();
    setPhase('turn');
  };

  // A lesson step: its line with its action in the widget's demo mode, then the next step. One
  // play per step (StrictMode runs effects twice; a demo action must not).
  const started = useRef<PierLessonStep | null>(null);
  const sayAgain = useRef<SayAgain<SpokenLine> | null>(null);
  sayAgain.current ??= createSayAgain<SpokenLine>();
  const again = sayAgain.current;
  /** Says a line the child asked to hear again: the one that was on screen at the press. */
  const hear = (l: SpokenLine) => sayLine(l.say, l.vars);
  // The line on screen as of this render, for the speaker's handler.
  const lineNow = useRef<SpokenLine | null>(null);
  lineNow.current = line;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new step is what plays
  useEffect(() => {
    if (!step || started.current === step) return;
    span.start();
    started.current = step;
    playing.current += 1;
    const mine = playing.current;
    const stale = () => playing.current !== mine || !mounted.current || left.current;
    again.reset();
    setCue(null);
    setPicture(null);
    void (async () => {
      if (step.childStep) {
        await giveTurn(step, stale);
        return;
      }
      setPhase('lesson');
      if (step._lead) {
        await sayLine(step._lead);
        if (stale()) return;
      }
      await Promise.all([sayLine(step.narration, step.vars), step.demo ? act(step.demo) : null]);
      await again.drain(hear, stale);
      if (stale()) return;
      show(runner, runner.next() as PierTask | null);
    })();
  }, [step, runner]);

  /** The child's answer on their turn in a faded example. */
  const onTurn = (turn: PierLessonStep, response: ResponseValue) => {
    setGiven({ widget: turn.widget, response });
    setPhase('checking');
    const latencyMs = time.elapsed();
    time.pause();
    const result = runner.lessonAnswer(response, { latencyMs });
    playing.current += 1;
    const mine = playing.current;
    const stale = () => playing.current !== mine || !mounted.current || left.current;
    if (result === 'done') {
      audio.sfx('chime');
      setCue({ kind: 'right', say: undefined });
      span.endAfter(Promise.resolve());
      setPhase('feedback');
    } else if (result === 'again') {
      setMissed(itemKey);
      void giveTurn(turn, stale);
    } else {
      // The demo does the child's steps, on a fresh widget brought to where the turn began.
      void (async () => {
        setPhase('lesson');
        again.reset();
        await restartWidget();
        for (const action of turn._prior) {
          if (stale()) return;
          await act(action);
        }
        // The invitation is still on screen while the widget is rebuilt: a press then is for it.
        await again.drain(hear, stale);
        for (const s of turn._turn ?? []) {
          if (stale()) return;
          await Promise.all([sayLine(s.say, s.vars), s.action ? act(s.action) : null]);
          await again.drain(hear, stale);
        }
        if (stale()) return;
        show(runner, runner.next() as PierTask | null);
      })();
    }
  };

  const speak = useCallback(
    (key: NarrationKey | undefined) => {
      if (key) void audio.say(key).catch(() => {});
    },
    [audio],
  );

  const end = useCallback(
    (r: PierTaskRunner) => {
      span.end();
      setTask(null);
      r.finish().then((s) => {
        setSummary(s);
        // Then the friend, once, and only if nothing cut the summary's line: a tap, the way out or
        // a sleeping tablet that cuts it leaves the thanks to the child's own tap.
        void sayThrough(audio, { key: lineFor(s) }).then((how) => {
          const gone = !mounted.current || left.current || document.visibilityState === 'hidden';
          const say = thanksNow.current(s);
          if (how !== 'done' || gone || !say) return;
          // A page put away stops them too, also while their clip still loads: the manager would
          // start it in the background.
          const hush = () => audio.cancelSpeech?.();
          document.addEventListener('visibilitychange', hush);
          void audio
            .say(say)
            .catch(() => {})
            .finally(() => document.removeEventListener('visibilitychange', hush));
        });
      }, raise);
    },
    [raise, lineFor, span, audio],
  );

  const onResponse = (response: ResponseValue) => {
    if (step && phaseNow.current === 'turn' && response.kind !== 'skip') {
      onTurn(step, response);
      return;
    }
    if (phaseNow.current !== 'answer' && phaseNow.current !== 'turn') return;
    // Only the placeholder answers a skip: the widget is missing, or it failed to load or render.
    // That is not the child's answer, so nothing is logged and the request ends here.
    if (response.kind === 'skip') {
      setPhase('checking');
      end(runner);
      return;
    }
    if (wrongAnswer.current !== null) {
      // Check is off until the answer changes: the same wrong answer is not sent again.
      if (JSON.stringify(response) === wrongAnswer.current) return;
      lockCheck(null);
    }
    if (item) setGiven({ widget: item.widget, response });
    setPhase('checking');
    setLine(null);
    dismissHelper();
    // A reader may answer while the prompt (or a hint's line) is still being said: it stops at the
    // submit (#34). Feedback lines wait for the line in progress, so without this the praise would
    // be queued behind the prompt and the look-again line would hold the widget for its length.
    if (reads.current) audio.cancelSpeech?.();
    const gen = helperGen.current;
    const latencyMs = time.elapsed();
    time.pause();
    runner.submit(response, { latencyMs, trace: [...trace.current] }).then((fb) => {
      // The child left while the answer was being written: no feedback plays on a screen that
      // is gone.
      if (!mounted.current || left.current) return;
      // The deterministic line plays now; the helper's line may follow it (06 §6, 07 §2). The
      // runner delivers it only within the 5 s window and before the child's next action.
      fb.onAiFeedback((aiLine, shown, intro) => {
        void import('@/ai/screen').then(
          (ui) => {
            if (!mounted.current || left.current || helperGen.current !== gen) return;
            setHelper({ line: aiLine, intro, shown, ui, up: false });
          },
          (e) => recordDiagnostic('pier.ai', e),
        );
      });
      if (fb.retry) {
        lockCheck(response);
        audio.sfx('knock');
        setCue({ kind: 'again', say: fb.say.key });
        const again = runner.next() as PierTask | null;
        if (again?.kind === 'item') setTask(again);
        if (fb.hint) {
          void playHint(fb.hint, { say: fb.say.key, shown: fb.shown });
        } else {
          speak(fb.say.key);
          time.start();
          setPhase('answer');
        }
      } else if (fb.solution) {
        audio.sfx('knock');
        setCue({ kind: 'onward', say: fb.say.key });
        void playSolution(fb.solution, { say: fb.say.key, shown: fb.shown });
      } else {
        if (fb.correct) audio.sfx('chime');
        setCue({ kind: fb.correct ? 'right' : 'onward', say: fb.say.key });
        setPhase('feedback');
        // The item's math time ends with its feedback: at Next, or 1.5 s after this line (04 §7a).
        const key = fb.say.key;
        span.endAfter(key ? audio.say(key).catch(() => {}) : Promise.resolve());
      }
    }, raise);
  };

  /** The lightbulb: the next rung of the ladder. */
  const onHint = () => {
    if (phaseNow.current !== 'answer') return;
    dismissHelper();
    const step = runner.hint();
    if (!step) return;
    const shown = runner.current() as PierTask | null;
    if (shown?.kind === 'item') setTask(shown);
    // The time spent so far on this try still counts; the hint itself does not.
    time.pause();
    void playHint(step);
  };

  const advance = (r: PierTaskRunner) => {
    setPhase('prompt');
    show(r, r.next() as PierTask | null);
  };

  const goNext = () => {
    if (phaseNow.current !== 'feedback') return;
    dismissHelper();
    span.end();
    // After the easy item that follows a frustration signal: offer a break first.
    if (runner.breakOffered()) {
      setPhase('prompt');
      setBreakOffer(true);
      speak('ui.pier.break');
      return;
    }
    advance(runner);
  };

  const answerBreak = (take: boolean) => {
    if (!breakOffer) return;
    audio.stop();
    runner.answerBreak(take);
    setBreakOffer(false);
    advance(runner);
  };

  // The helper shows once the screen's own lines are over: the item waits for an answer again,
  // or for "next". It says its words after the line in progress. The line goes into the log when
  // its words are committed to the screen (HelperCard's `onShown`, after the introduction), never
  // for a line dismissed before that. A helper that is gone (dismissed, or the screen left any
  // way) shows and says nothing more.
  useEffect(() => {
    if (!helper || helper.up || (phase !== 'answer' && phase !== 'feedback')) return;
    const gen = helperGen.current;
    const alive = () => helperGen.current === gen && mounted.current && !left.current;
    setHelper({ ...helper, up: true });
    void helper.ui.runHelperTurn(audio, helper, {
      alive,
      showing: setHelperShowing,
      talking: setHelperTalking,
    });
  }, [helper, phase, audio]);

  // A tap anywhere but on the helper dismisses it (07 §7).
  const helperUp = Boolean(helper?.up);
  useEffect(() => {
    if (!helperUp) return;
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('[data-testid="ai-helper"]'))
        dismissHelper();
    };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  }, [helperUp, dismissHelper]);

  const leave = () => {
    span.end();
    left.current = true;
    dismissHelper();
    playing.current += 1;
    audio.stop();
    runner.finish().then(onLeave, raise);
  };

  if (summary) {
    const doneLine = lineFor(summary);
    const thanks = thanksFor(summary);
    return (
      <PlayFrame
        top={
          <>
            <HomeButton onPress={leave} />
            {friend && thanks && (
              <FriendThanks friend={friend} say={thanks} pier={!scene?.ground} />
            )}
          </>
        }
        testId="pier-summary"
        shore="full"
        workshop={scene?.workshop}
        ground={scene?.ground}
      >
        <div className="flex h-full flex-col items-center justify-center gap-8">
          <div className="flex items-center gap-5">
            <SpeechBubble say={doneLine} tail="none" tone="sun" showText />
            <ReplayButton onPress={() => speak(doneLine)} />
          </div>
          {scene ? scene.parade(summary) : <Beads done={summary.items} total={summary.items} />}
          <BigButton
            label="ui.btn.okay"
            icon={<icons.CheckIcon tone="light" />}
            tone="leaf"
            showLabel
            onPress={leave}
          />
        </div>
      </PlayFrame>
    );
  }

  if (breakOffer) {
    return (
      <BreakOffer
        workshop={scene?.workshop}
        ground={scene?.ground}
        onKeep={() => answerBreak(false)}
        onBreak={() => answerBreak(true)}
        onLeave={leave}
      />
    );
  }

  const turnMissed = !cue && missed === itemKey && given !== null;
  const moment: SceneMoment = {
    key: itemKey,
    phase,
    cue,
    given: cue || turnMissed ? given : null,
    ...(turnMissed ? { missed: true } : {}),
    ...(item ? { item: { skillId: item.skillId, params: item.params } } : {}),
    ...(item ? { question: { templateId: item.templateId, widget: item.widget } } : {}),
  };
  const progressNow = runner.progress();

  const lessonControls = step
    ? {
        onReplay: () => {
          // While the lesson plays by itself (a demo step, the hand-over of a turn, the demo
          // taking a turn over), the line on screen comes once more before it moves on; on the
          // child's turn and after it, it is said again at once.
          if (phaseNow.current === 'lesson') {
            again.ask(lineNow.current ?? { say: step.narration, vars: step.vars });
          } else void audio.say(step.narration, step.vars).catch(() => {});
        },
        onSkip: step._canSkip
          ? () => {
              const upcoming = runner.skipWorked() as PierTask | null | undefined;
              if (upcoming === undefined) return;
              audio.stop();
              show(runner, upcoming);
            }
          : null,
      }
    : null;

  return (
    <PlayItemScreen
      workshop={scene?.workshop}
      ground={scene?.ground}
      dressing={scene?.dressing}
      scene={scene?.over?.(progressNow, moment)}
      bottom={scene?.bottom(progressNow, moment)}
      item={
        item ??
        (step && {
          templateId: step.templateId,
          widget: step.widget,
          prompt: { narration: step.narration, vars: step.vars },
        })
      }
      lesson={lessonControls}
      tier={task?.kind === 'item' ? task.tier : (step?._tier ?? 'abstract')}
      itemKey={itemKey}
      phase={phase}
      cue={cue}
      line={line}
      picture={picture}
      demo={demo}
      progress={progressNow}
      onLeave={leave}
      onNext={goNext}
      onHint={onHint}
      onReplayPrompt={() => {
        // The instruction comes back into the bubble, to hear and (from grade 1) to read.
        dismissHelper();
        setLine(null);
        if (item) void audio.say(item.prompt.narration, item.prompt.vars).catch(() => {});
      }}
      onClosePicture={() => setPicture(null)}
      // The request's first widget is on screen (05 §2: within 10 s of the tap; once per tap).
      helper={
        helper?.up ? (
          <helper.ui.HelperCard
            line={helper.line}
            showing={helperShowing}
            talking={helperTalking}
            onReplay={() => {
              // A tap says again what is on show.
              audio.cancelHelperLines?.();
              setHelperTalking(true);
              const said =
                helperShowing === 'intro'
                  ? helper.ui.sayIntro(audio)
                  : helper.ui.sayLine(audio, helper.line);
              void said.then(() => setHelperTalking(false));
            }}
            onShown={helper.shown}
          />
        ) : null
      }
      onWidgetMount={firstProblem.shown}
      onResponse={onResponse}
      checkLocked={checkLocked}
      onAnswerInput={() => {
        if (phaseNow.current !== 'answer' && phaseNow.current !== 'turn') return;
        lockCheck(null);
        // A reader's first input stops the story being told (06 §5), before the widget's own
        // read-aloud of the same tap can start. A feedback line that is sounding plays on.
        if (telling.current) {
          telling.current = false;
          audio.cancelSpeech?.({ keepFeedback: true });
        }
      }}
      onInteract={(e) => {
        if (phaseNow.current === 'answer' || phaseNow.current === 'turn') lockCheck(null);
        idle.current?.touch();
        trace.current.push(e);
        touched.current += 1;
        // Text mode: the first input starts an armed answer time (`answerTime`); otherwise no-op.
        if (phaseNow.current === 'answer') time.go();
        if (phaseNow.current === 'answer' || phaseNow.current === 'turn') dismissHelper();
        // The child is at work on another try: the scene no longer shows the answer before it.
        if (phaseNow.current === 'answer' || phaseNow.current === 'turn') {
          setGiven((g) => (g ? null : g));
          setMissed(null);
        }
      }}
    />
  );
}
