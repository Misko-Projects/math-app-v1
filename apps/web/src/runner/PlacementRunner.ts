// The placement adventure's runner (04 §5, 05 §10 step 4; Refs #26). Framework-free, beside the
// TaskRunner: a probe is an item made exactly as a lesson makes one (`generateItem` from the
// template and the probe's seed, the answer left out, drawn by the same widget), but nothing about
// the answer is shown: no right or wrong, no hint, no second try, no tier step-down.
//
// One answer (or "I haven't learned this") writes, in ONE transaction: the `attempt` (context
// `placement`), the `placement.probe`, and, when that probe stopped the placement, its
// `placement.completed`. The run is advanced only after the write committed, so a failed write
// leaves the same probe on screen; a second submission of the same probe is refused by the
// engine's seed check before anything is written.

import {
  type AttemptPayload,
  type ChildContext,
  type EventPayloads,
  FORMAT_DEFAULT_REPRESENTATION,
  type GeneratedItem,
  type ItemTemplate,
  type PlannedTask,
  type PresentedItem,
  type ResponseValue,
  type SkillGraph,
  type TemplateId,
} from '@number-island/shared';
import type { DataStore } from '@/data/store';
import type { PlacementEngine, PlacementRun } from '@/placement/adventure';
import type { RunnerSession } from './TaskRunner';

/** A wrong answer this fast counts as a rapid tap (04 §6.4 rule 4), as in the TaskRunner. */
const RAPID_TAP_MS = 800;

export interface Probe {
  task: PlannedTask;
  /** The item with its answer left out, for the widget. */
  item: PresentedItem;
}

export interface PlacementRunnerDeps {
  engine: PlacementEngine;
  store: Pick<DataStore, 'appendBatch' | 'now'>;
  graph: SkillGraph;
  child: ChildContext;
  session: Pick<RunnerSession, 'sessionId' | 'recordMath' | 'recordItem'>;
  /** Whether the screen can draw a template (the Practice Pier's `pierPlayable`). */
  hosts(template: ItemTemplate): boolean;
  /**
   * Whether the log already holds an answer to this probe (another paired tablet answered the same
   * open box): then nothing is written and `answer` rejects with `ProbeAnsweredElsewhere`.
   */
  answered?(placementId: string, seed: number): Promise<boolean>;
  /**
   * The local day of a timestamp. An answer whose batch is written on another day than the one the
   * run was rebuilt on is not written (`answer` rejects with `DayChanged`; checked inside the
   * write's transaction against the batch's one timestamp): the screen rebuilds the run, which
   * opens the new day's mini-session, and the same box comes back.
   */
  dayOf?(ts: number): string;
  /**
   * Called as soon as an answer that ended the mini-session or the placement is written, before the
   * screen's beat (a reload during the beat must not lose a frustration stop).
   */
  onStop?(run: PlacementRun): void;
}

/** The local day changed under an open mini-session: rebuild the run from the log. */
export class DayChanged extends Error {
  constructor() {
    super('placement: the day changed under the open mini-session');
    this.name = 'DayChanged';
  }
}

/** The probe on screen was answered on another device: rebuild the run from the log. */
export class ProbeAnsweredElsewhere extends Error {
  constructor(placementId: string, seed: number) {
    super(`placement ${placementId}: probe ${seed} was already answered`);
    this.name = 'ProbeAnsweredElsewhere';
  }
}

export interface PlacementRunner {
  /** The run as of the last committed answer. */
  run(): PlacementRun;
  /** The probe on screen, or null once the mini-session or the placement has ended. */
  current(): Probe | null;
  /** A long idle period while the probe waited for an answer (a frustration signal). */
  idle(): void;
  /**
   * The child's answer, or `skip` ("I haven't learned this"). Resolves once it is written.
   * `itemMs` is the probe's span on screen, from its prompt to the end of its thanks beat: the
   * session's math time (04 §7a); without it the latency counts, as before.
   */
  answer(r: ResponseValue, meta: { latencyMs: number; itemMs?: number }): Promise<PlacementRun>;
}

/** k for a k-choice item (the BKT guess becomes 1/k), when the widget lists its choices. */
function choiceCount(item: GeneratedItem): number | undefined {
  if (item.answer.kind !== 'choice') return undefined;
  const w = item.widget as unknown as Record<string, unknown>;
  for (const key of ['choices', 'options', 'cards']) {
    const list = w[key];
    if (Array.isArray(list) && list.length >= 2) return list.length;
  }
  return undefined;
}

export function createPlacementRunner(
  deps: PlacementRunnerDeps,
  start: PlacementRun,
): PlacementRunner {
  const { engine, store, graph, child, session } = deps;
  const ctx = { graph, child };
  let run = start;
  const startDay = deps.dayOf?.(store.now());
  let idled = false;
  let busy = false;
  let shown: { task: PlannedTask; item: GeneratedItem; probe: Probe } | null = null;

  /** The probe's template, or another probe template of the skill the screen can draw. */
  const templateFor = (task: PlannedTask): ItemTemplate | null => {
    const planned = graph.templates[task.templateId];
    if (planned && deps.hosts(planned)) return planned;
    const ids: TemplateId[] = [
      ...engine.probeTemplates(graph, task.skillId),
      ...(graph.skills[task.skillId]?.templates ?? []),
    ];
    for (const id of ids) {
      const t = graph.templates[id];
      if (t && deps.hosts(t)) return t;
    }
    return null;
  };

  const present = (): void => {
    shown = null;
    idled = false;
    const task = engine.nextProbe(run, ctx);
    if (!task) return;
    const tpl = templateFor(task);
    if (!tpl) throw new Error(`placement: no template of ${task.skillId} can be shown`);
    // 04 §5 step 2: one item at the reference difficulty.
    const item = engine.generateItem(tpl, task.seed, { difficulty: 0 });
    const { answer: _answer, ...presented } = item;
    shown = { task, item, probe: { task: { ...task, templateId: tpl.id }, item: presented } };
  };
  present();

  return {
    run: () => run,
    current: () => shown?.probe ?? null,
    idle() {
      if (shown) idled = true;
    },
    async answer(r, meta) {
      const now = shown;
      if (!now || busy) throw new Error('placement: no probe is waiting for an answer');
      busy = true;
      try {
        const { item } = now;
        const latencyMs = Math.max(0, Math.round(meta.latencyMs));
        const skipped = r.kind === 'skip';
        const correct = !skipped && engine.checkResponse(item, r).correct;
        const choices = choiceCount(item);
        const { run: next, event } = engine.recordProbe(run, ctx, {
          skillId: item.skillId,
          templateId: item.templateId,
          seed: item.seed,
          correct,
          skipped,
          latencyMs,
          ts: store.now(),
          tier: item.tier,
          ...(choices !== undefined ? { choices } : {}),
          frustrationSignal: idled || (!correct && latencyMs < RAPID_TAP_MS),
        });
        const tpl = graph.templates[item.templateId];
        const attempt: AttemptPayload = {
          sessionId: session.sessionId,
          skillId: item.skillId,
          templateId: item.templateId,
          seed: item.seed,
          params: item.params,
          format: item.format,
          tier: item.tier,
          representation: tpl?.representation ?? FORMAT_DEFAULT_REPRESENTATION[item.format],
          response: r,
          correct,
          partialCredit: correct ? 1 : 0,
          latencyMs,
          hintsUsed: 0,
          attemptNo: 1,
          misconceptionIds: [],
          context: 'placement',
          workshopId: null,
        };
        const completed: EventPayloads['placement.completed'] | null =
          next.done !== null ? engine.completePlacement(next) : null;
        await store.appendBatch(
          [
            { type: 'attempt', payload: attempt },
            { type: 'placement.probe', payload: event },
            ...(completed ? [{ type: 'placement.completed' as const, payload: completed }] : []),
          ],
          {
            childId: child.childId,
            // In the write's transaction: of two answers to one box, only the first is written.
            guard: async (ts) => {
              if (startDay !== undefined && deps.dayOf?.(ts) !== startDay) throw new DayChanged();
              if (await deps.answered?.(run.placementId, item.seed)) {
                throw new ProbeAnsweredElsewhere(run.placementId, item.seed);
              }
            },
          },
        );
        session.recordMath(
          meta.itemMs !== undefined && Number.isFinite(meta.itemMs)
            ? Math.max(0, Math.round(meta.itemMs))
            : latencyMs,
        );
        session.recordItem();
        run = next;
        if (next.done !== null || next.session.ended !== null) deps.onStop?.(next);
        present();
        return run;
      } finally {
        busy = false;
      }
    },
  };
}
