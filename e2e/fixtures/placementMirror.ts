// The engine and the built content in the spec's own Node process (Refs #26). Two uses:
// - a probe on screen: the spec regenerates its item from the template and seed the placement
//   screen shows (`data-template`, `data-seed`), so it knows the answer and enters it in the real
//   widget. Nothing about the answer is ever on the page.
// - journey 3's earlier days: the same engine plays them (every answer right) from an empty start,
//   which is where the app starts a new child's adventure, and the spec writes the events.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as engine from '@number-island/engine';
import { foldLearnerState } from '@number-island/engine/shell';
import {
  type AttemptPayload,
  type ChildContext,
  defaultChildSettings,
  FORMAT_DEFAULT_REPRESENTATION,
  type GeneratedItem,
  type Grade,
  type ItemTemplate,
  type SkillGraph,
} from '@number-island/shared';
import type { LocalEvent } from './localChild';

const dist = (name: string) =>
  JSON.parse(
    readFileSync(
      fileURLToPath(new URL(`../../packages/content/dist/${name}.json`, import.meta.url)),
      'utf8',
    ),
  );

let graph: SkillGraph | null = null;

function content(): SkillGraph {
  if (graph) return graph;
  const templates = dist('templates') as ItemTemplate[];
  const templateStats = dist('template-stats');
  graph = engine.buildSkillGraph({
    contentVersion: 'e2e',
    skills: dist('skills'),
    templates,
    graph: dist('graph'),
    templateStats,
  });
  engine.initContent({
    templates,
    narration: dist('narration'),
    misconceptions: dist('misconceptions'),
    templateStats,
  });
  return graph;
}

/** The shipped skill graph, built as the app builds it (for the planner's frontier in a spec). */
export function skillGraph(): SkillGraph {
  return content();
}

/** The probe's item, made exactly as the app makes it (04 §5: reference difficulty). */
export function probeItem(templateId: string, seed: number): GeneratedItem {
  const g = content();
  const tpl = g.templates[templateId];
  if (!tpl) throw new Error(`no template ${templateId}`);
  return engine.generateItem(tpl, seed, { difficulty: 0 });
}

/**
 * The item an attempt was made on, from what its event records (template, seed, params): a
 * workshop spec answers it right on its second try, knowing the answer from the log, never the page.
 */
export function attemptItem(
  templateId: string,
  seed: number,
  params: Record<string, number | string | boolean>,
): GeneratedItem {
  const tpl = content().templates[templateId];
  if (!tpl) throw new Error(`no template ${templateId}`);
  // The item the child was shown (`rebuildItem`), else built from the params (#35).
  return (
    engine.rebuildItem(tpl, seed, params) ?? engine.generateItemFromParams(tpl, params, { seed })
  );
}

/** Every skill id in the built content. */
export function skillIds(): string[] {
  return Object.keys(content().skills);
}

/** The skill's grade label. */
export function gradeOf(skillId: string): string | undefined {
  return content().skills[skillId]?.grade;
}

/** The built content's version (the app writes it on every event). */
export function contentVersion(): string {
  return (dist('manifest') as { contentVersion: string }).contentVersion;
}

/**
 * One earlier practice attempt on a template (as the app writes it), answered wrong: the skill is
 * then being learned, past its lesson, so a spec's request starts with practice items.
 */
export function pastAttempt(childId: string, templateId: string, ts: number): LocalEvent {
  const tpl = content().templates[templateId] as ItemTemplate;
  const item = engine.generateItem(tpl, 1);
  const attempt: AttemptPayload = {
    sessionId: '019c0000-5e55-7000-8000-0000000a77e1',
    skillId: item.skillId,
    templateId: item.templateId,
    seed: item.seed,
    params: item.params,
    format: item.format,
    tier: item.tier,
    representation: tpl.representation ?? FORMAT_DEFAULT_REPRESENTATION[item.format],
    response: { kind: 'skip' },
    correct: false,
    partialCredit: 0,
    latencyMs: 3000,
    hintsUsed: 0,
    attemptNo: 1,
    misconceptionIds: [],
    context: 'practice',
    workshopId: null,
  };
  return { type: 'attempt', childId, ts, payload: attempt as unknown as Record<string, unknown> };
}

/** A right response for an item, as the attempt records it. */
function responseFor(item: GeneratedItem): AttemptPayload['response'] {
  const a = item.answer as unknown as Record<string, unknown>;
  if (a.kind === 'number' && typeof a.value === 'number') return { kind: 'number', value: a.value };
  if (a.kind === 'numbers' && Array.isArray(a.values))
    return { kind: 'numbers', values: a.values as number[] };
  if (a.kind === 'choice' && typeof a.id === 'string') return { kind: 'choice', id: a.id };
  if (a.kind === 'placement' && typeof a.value === 'number')
    return { kind: 'placement', value: a.value };
  return { kind: 'state', value: {} };
}

const AGE_BAND = { K: '5-6', '1': '5-6', '2': '7-8', '3': '7-8' } as const;

function childOf(childId: string, grade: 'K' | '1' | '2' | '3', advanced: boolean): ChildContext {
  return {
    childId,
    grade: grade as Grade,
    ageBand: AGE_BAND[grade],
    advanced,
    isK: grade === 'K',
    settings: defaultChildSettings(grade as Grade),
  };
}

/**
 * The events of `days` mini-sessions of a new child's adventure, every answer right, one day each,
 * the first day starting at `start`: per day a `session.started`, then per probe its `attempt` and
 * `placement.probe` (as the app writes them). Returns the events and whether the placement stopped.
 */
export function allRightDays(opts: {
  childId: string;
  grade: 'K' | '1' | '2' | '3';
  advanced: boolean;
  placementId: string;
  days: number;
  start: number;
  dayMs?: number;
}): { events: LocalEvent[]; done: boolean; completed: Record<string, unknown> | null } {
  const g = content();
  const child = childOf(opts.childId, opts.grade, opts.advanced);
  const ctx = { graph: g, child };
  const state = foldLearnerState([], g, { childId: child.childId, isK: child.isK });
  let run = engine.startPlacement({ ...ctx, state, placementId: opts.placementId, strand: null });
  const events: LocalEvent[] = [];
  for (let d = 0; d < opts.days && run.done === null; d += 1) {
    let ts = opts.start + d * (opts.dayMs ?? 86_400_000);
    const sessionId = `019c0000-5e55-7000-8000-${(d + 1).toString(16).padStart(12, '0')}`;
    events.push({
      type: 'session.started',
      childId: child.childId,
      ts,
      payload: { sessionId, budgetMinutes: 15, trigger: 'child' },
    });
    if (d > 0) run = engine.beginPlacementSession(run);
    for (let task = engine.nextProbe(run, ctx); task; task = engine.nextProbe(run, ctx)) {
      const tpl = g.templates[task.templateId] as ItemTemplate;
      const item = engine.generateItem(tpl, task.seed, { difficulty: 0 });
      ts += 5000;
      const rec = engine.recordProbe(run, ctx, {
        skillId: item.skillId,
        templateId: item.templateId,
        seed: item.seed,
        correct: true,
        skipped: false,
        latencyMs: 3000,
        ts,
        tier: item.tier,
      });
      run = rec.run;
      const attempt: AttemptPayload = {
        sessionId,
        skillId: item.skillId,
        templateId: item.templateId,
        seed: item.seed,
        params: item.params,
        format: item.format,
        tier: item.tier,
        representation: tpl.representation ?? FORMAT_DEFAULT_REPRESENTATION[item.format],
        response: responseFor(item),
        correct: true,
        partialCredit: 1,
        latencyMs: 3000,
        hintsUsed: 0,
        attemptNo: 1,
        misconceptionIds: [],
        context: 'placement',
        workshopId: null,
      };
      events.push({
        type: 'attempt',
        childId: child.childId,
        ts,
        payload: attempt as unknown as Record<string, unknown>,
      });
      events.push({
        type: 'placement.probe',
        childId: child.childId,
        ts: ts + 1,
        payload: rec.event as unknown as Record<string, unknown>,
      });
    }
  }
  return {
    events,
    done: run.done !== null,
    // The completion the app writes with the stopping probe (for a seeded finished adventure).
    completed:
      run.done !== null
        ? (engine.completePlacement(run) as unknown as Record<string, unknown>)
        : null,
  };
}
