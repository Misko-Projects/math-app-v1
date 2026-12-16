// The dev Content Browser's read-out (03 §10.1 step 9): for one template at a seed and a
// difficulty target, the item the engine makes and what a reviewer checks on it: the prompt's
// narration text, the hint ladder, the answer and the difficulty breakdown. The same lines
// `pnpm content:sample` prints. Dev flag only; lives in the Practice Pier's lazy chunk. The engine
// comes in as a parameter (the app loads its item core with `import()`, 02 §6a), so the Pier chunk
// never bundles it.

/** The engine functions the read-out uses. */
export type ReadoutEngine = Pick<
  typeof EngineModule,
  'featureWeight' | 'generateItem' | 'itemFeatures' | 'registry' | 'render' | 'checkResponse'
>;

import type * as EngineModule from '@number-island/engine';
import type { GeneratedItem, ItemTemplate, SkillGraph } from '@number-island/shared';
import { type Resident, requestingResident, residentEngine } from '@/runner/resident';

/**
 * The engine as the runner presents it for the content browser's request (`residentId: 'guide'`,
 * pierRequest): every item, hint and story about the resident who asked, with the runner's own
 * functions, so a `@resident` never reaches the widget or the read-out.
 */
export function inspectEngine<E extends typeof EngineModule>(
  engine: E,
  residents: readonly Resident[],
): E {
  return residentEngine(engine, requestingResident(residents, 'guide'));
}

export interface TargetRange {
  min: number;
  max: number;
  /** The reference target a lesson's typical example aims at (03 §6.1). */
  median: number;
}

/** The difficulty range a template's items span (template stats), or −2…2 without stats. */
export function targetRange(graph: SkillGraph, templateId: string): TargetRange {
  const s = graph.templateStats[templateId];
  if (!s) return { min: -2, max: 2, median: 0 };
  const round = (x: number) => Math.round(x * 100) / 100;
  return { min: round(s.min), max: round(s.max), median: round(s.median) };
}

/** The item at a seed and target, exactly as the runner would generate it. */
export function inspectItem(
  engine: ReadoutEngine,
  template: ItemTemplate,
  seed: number,
  target: number,
): GeneratedItem {
  return engine.generateItem(template, seed, { difficulty: target });
}

export function answerText(item: GeneratedItem): string {
  const a = item.answer;
  switch (a.kind) {
    case 'number':
      return `number ${a.value}${a.tolerance ? ` ± ${a.tolerance}` : ''}`;
    case 'numbers':
      return `numbers ${JSON.stringify(a.values)}${a.ordered ? ' (ordered)' : ''}`;
    case 'choice':
      return `choice ${a.id}`;
    case 'placement':
      return `placement ${a.value} ± ${a.tolerance}`;
    case 'state':
      return `state ${a.checker} ${JSON.stringify(a.target)}`;
  }
}

export interface HintLine {
  level: number;
  kind: string;
  text: string;
  /** Widget ops the hint plays, and the overlay picture's kind, if any. */
  extras: string[];
}

export function hintLines(engine: ReadoutEngine, item: GeneratedItem): HintLine[] {
  return item.hints.map((h) => ({
    level: h.level,
    kind: h.kind,
    text: engine.render(h.say, h.vars ?? {}),
    extras: [
      ...(h.actions ?? []).map((a) => `op ${a.op}`),
      ...(h.overlay ? [`overlay ${h.overlay.kind}`] : []),
    ],
  }));
}

/** A verdict's feedback line as the child hears it, with its key: "Try again. (fb.x.retry)". */
export function feedbackText(engine: ReadoutEngine, key: string): string {
  if (!key) return '';
  const text = engine.render(key);
  return text === key ? key : `${text} (${key})`;
}

export interface DifficultyBreakdown {
  total: number;
  base: number;
  /** Each non-zero feature: its weight times its value. */
  terms: { feature: string; weight: number; value: number }[];
}

export function difficultyBreakdown(
  engine: ReadoutEngine,
  template: ItemTemplate,
  item: GeneratedItem,
): DifficultyBreakdown {
  const g = engine.registry.get(template.generator);
  const terms = Object.entries(engine.itemFeatures(item, template))
    .filter(([, x]) => x !== 0)
    .map(([feature, x]) => ({
      feature,
      weight: g ? (engine.featureWeight(template, g, feature) ?? 0) : 0,
      value: Number(x.toFixed(3)),
    }));
  return { total: item.difficulty, base: template.difficulty.base, terms };
}

/** What the Inspect view shows: a template at a seed and a difficulty target. */
export interface Inspect {
  templateId: string;
  seed: number;
  /** Null: the template's median (the reference target). */
  target: number | null;
  /** False: the read-out panel starts hidden (`&readout=0`). */
  readout?: boolean;
  /**
   * The item on the child's own play screen, with no dev controls (`&readout=child`): its bar,
   * speaker and spoken-number card as a child sees them, for measuring and screenshots (#240).
   */
  child?: true;
}

/**
 * `?browse&inspect=<templateId>[&seed=<n>][&target=<difficulty>][&readout=0|child]` opens the Inspect view
 * (bookmarkable; recordings use it).
 */
export function inspectFromQuery(query: URLSearchParams): Inspect | null {
  const templateId = query.get('inspect');
  if (!templateId) return null;
  const seed = Number(query.get('seed'));
  const target = query.get('target');
  return {
    templateId,
    seed: Number.isInteger(seed) && seed > 0 ? seed : 1,
    target: target !== null && Number.isFinite(Number(target)) ? Number(target) : null,
    ...(query.get('readout') === '0' ? { readout: false } : {}),
    ...(query.get('readout') === 'child' ? { readout: false, child: true as const } : {}),
  };
}
