// 03 §5.3 `generateItem(t, seed, target?)` (02 §5.2), implemented once for every generator, and
// `itemKey` for repeat avoidance.

import { canonicalJson } from '@number-island/content/canonical';
import type { GeneratedItem, ItemTemplate, ParamSpec, ParamValues } from '@number-island/shared';
import { boundTemplateStats } from '../content/binding';
import { constraintHolds } from '../content/expr';
import { render } from '../content/render';
import { CROWDED_LINE, crowdedLineCards } from '../formats/order';
import { registry } from '../generators';
import { GenerationError, type GeneratorDef, type GeneratorOutput } from '../generators/types';
import { createRng, type Rng } from '../rng';
import { devLog } from './devlog';
import { difficulty, resolvedWeights } from './difficulty';
import { spokenCard } from './spoken';

export const CANDIDATES_WITH_TARGET = 24;
export const REJECTION_TRIES = 200;

/** Generator param defaults overridden by the template's params (03 §5.3). */
export function mergedSpec(t: ItemTemplate, g: GeneratorDef): Record<string, ParamSpec> {
  const spec: Record<string, ParamSpec> = {};
  for (const [name, decl] of Object.entries(g.params)) spec[name] = decl.default;
  return { ...spec, ...t.params };
}

function accepted(t: ItemTemplate, g: GeneratorDef, p: ParamValues): boolean {
  if (g.accepts && !g.accepts(p, t)) return false;
  return (t.constraints ?? []).every((c) => constraintHolds(c, p));
}

export function requireGenerator(t: ItemTemplate): GeneratorDef {
  const g = registry.get(t.generator);
  if (!g) throw new GenerationError(t.id, 0, `generator ${t.generator} is not registered`);
  if (!g.formats.includes(t.format)) {
    throw new GenerationError(t.id, 0, `generator ${t.generator} does not build ${t.format}`);
  }
  return g;
}

/**
 * Why what a generator built is never shown, or null: an order card has no room for its number line
 * (03 §5). Every item a child or parent sees is built here, targeted and authored ones too, which
 * content validation does not check against the format's schema.
 */
const unshowable = ({ widget }: GeneratorOutput): string | null =>
  widget.format === 'order' && crowdedLineCards(widget).length > 0 ? CROWDED_LINE : null;

interface Candidate {
  i: number;
  out: GeneratorOutput;
  d: number;
}

export function generateItem(
  t: ItemTemplate,
  seed: number,
  target?: { difficulty: number },
): GeneratedItem {
  const g = requireGenerator(t);
  const root = createRng(seed).fork(t.id);
  const spec = mergedSpec(t, g);
  const weights = resolvedWeights(t, g);
  const n = target ? CANDIDATES_WITH_TARGET : 1;
  const candidates: Candidate[] = [];
  let refused: string | null = null;
  for (let i = 0; i < n; i += 1) {
    const drawn = drawCandidate(t, g, spec, weights, root, i, target);
    if (!drawn) continue;
    const out = g.build({ params: drawn.params, template: t, rng: drawn.rng.fork('build') });
    const why = unshowable(out);
    if (why) refused = why;
    else candidates.push({ i, out, d: difficulty(t, g, out.features) });
  }
  if (candidates.length === 0) {
    throw new GenerationError(t.id, seed, refused ?? 'no draw satisfied the constraints');
  }
  let best = candidates[0] as Candidate;
  if (target) {
    for (const c of candidates) {
      if (Math.abs(c.d - target.difficulty) < Math.abs(best.d - target.difficulty)) best = c;
    }
    const stats = boundTemplateStats()[t.id];
    if (stats && (target.difficulty < stats.p10 || target.difficulty > stats.p90)) {
      devLog({
        event: 'difficulty.miss',
        templateId: t.id,
        seed,
        target: target.difficulty,
        difficulty: best.d,
      });
    }
  }
  return itemOf(t, seed, best.out, best.d);
}

/**
 * Candidate `i` of `generateItem(t, seed, target?)`: its params and its stream in the state its
 * build forks from (after the draws that sampled it). Null when every rejection try failed.
 * `generateItem` and `rebuildItem` both draw through here, so they consume the stream alike.
 */
function drawCandidate(
  t: ItemTemplate,
  g: GeneratorDef,
  spec: Record<string, ParamSpec>,
  weights: Record<string, number>,
  root: Rng,
  i: number,
  target: { difficulty: number } | undefined,
): { params: ParamValues; rng: Rng } | null {
  const r = root.fork(`c${i}`);
  for (let k = 0; k < REJECTION_TRIES; k += 1) {
    const raw =
      target && g.sampleToward && i % 2 === 1
        ? g.sampleToward(spec, r, target.difficulty, weights)
        : g.sample(spec, r);
    const p = { ...raw, ...g.derive(raw) };
    if (accepted(t, g, p)) return { params: p, rng: r };
  }
  return null;
}

/**
 * The item an attempt was shown, rebuilt from what the attempt stores: its template, seed and
 * params (02 §5.8). `generateItem` builds the chosen candidate from that candidate's own stream,
 * so the item cannot be rebuilt from the params alone (`generateItemFromParams` draws a different
 * stream: other shapes on the cards, other choices, other story nouns). This replays the
 * candidates in `generateItem`'s order (c0, c1, …), each sampled as the original call sampled it,
 * and builds the first one whose params are the stored ones from its stream as the original build
 * saw it. The first match is the one shown: an earlier candidate with the same params would have
 * the same difficulty and win the tie. The odd candidates of a targeted call use `sampleToward`;
 * the only generator with one (compare.numbers) ignores the target, so any target replays them.
 * Null when no candidate has these params (an authored example, a lesson's fixed params, content
 * that changed since): the caller falls back to `generateItemFromParams`.
 */
/**
 * Params a generator gained after attempts were stored (#17 slices 7a and 7b), by generator id. An
 * older record lacks them; at their constant default they draw the item it was shown.
 */
const PARAMS_ADDED_LATER: Readonly<Record<string, readonly string[]>> = {
  'compare.numbers': ['pair'],
  'numberline.place': ['warmer'],
  'pv.number': ['tenAsk'],
};

export function rebuildItem(
  t: ItemTemplate,
  seed: number,
  params: Readonly<ParamValues>,
): GeneratedItem | null {
  const g = requireGenerator(t);
  const root = createRng(seed).fork(t.id);
  const spec = mergedSpec(t, g);
  const weights = resolvedWeights(t, g);
  const wanted = canonicalJson(params);
  for (let i = 0; i < CANDIDATES_WITH_TARGET; i += 1) {
    const drawn = drawCandidate(t, g, spec, weights, root, i, { difficulty: 0 });
    if (!drawn) continue;
    const out = g.build({ params: drawn.params, template: t, rng: drawn.rng.fork('build') });
    if (unshowable(out)) continue;
    // A param added to the generator after attempts were stored (PARAMS_ADDED_LATER), missing from
    // the record and at the generator's constant default that the template does not override, is
    // not compared: the default keeps the old item, pinned by the content fingerprints. Any other
    // missing param still fails the match.
    const later = PARAMS_ADDED_LATER[t.generator] ?? [];
    const recorded = Object.fromEntries(
      Object.entries(out.params).filter(([k, v]) => {
        if (Object.hasOwn(params, k) || !later.includes(k)) return true;
        const d = g.params[k]?.default;
        return Object.hasOwn(t.params ?? {}, k) || !(d?.kind === 'const' && d.value === v);
      }),
    );
    if (canonicalJson(recorded) === wanted) {
      return itemOf(t, seed, out, difficulty(t, g, out.features));
    }
  }
  return null;
}

function itemOf(t: ItemTemplate, seed: number, out: GeneratorOutput, d: number): GeneratedItem {
  return {
    templateId: t.id,
    skillId: t.skillId,
    seed,
    format: t.format,
    tier: t.tier,
    params: out.params,
    prompt: {
      narration: t.narration.prompt,
      vars: out.vars,
      text: render(t.narration.prompt, out.vars),
    },
    // K27 (#240): a format without a picture slot shows the numbers its prompt says on a card.
    widget: t.said ? { ...out.widget, said: spokenCard(t.said, out.vars) } : out.widget,
    answer: out.answer,
    hints: out.hints,
    difficulty: d,
  };
}

/**
 * Builds an item from fixed params (authored lesson examples, 03 §6.1; misconception examples,
 * V18). Params the caller does not give are drawn from `seed` as usual. Throws GenerationError
 * when the generator rejects the params, or when `checkConstraints` is set and a template
 * constraint fails.
 */
export function generateItemFromParams(
  t: ItemTemplate,
  params: Readonly<ParamValues>,
  opts: { seed?: number; checkConstraints?: boolean } = {},
): GeneratedItem {
  const fixed: ItemTemplate = {
    ...t,
    params: {
      ...t.params,
      ...Object.fromEntries(
        Object.entries(params).map(([k, v]) => [k, { kind: 'const' as const, value: v }]),
      ),
    },
    constraints: opts.checkConstraints ? t.constraints : [],
  };
  return generateItem(fixed, opts.seed ?? 0);
}

/**
 * The raw features of a generated item (rebuilt from its params; layout randomness never changes
 * a feature value). Used by validation (V13) and the property test (step 8).
 */
export function itemFeatures(item: GeneratedItem, t: ItemTemplate): Record<string, number> {
  const g = requireGenerator(t);
  return g.build({ params: item.params, template: t, rng: createRng(item.seed).fork('features') })
    .features;
}

/** Identifies repeats: the template plus its canonical params (03 §5.3). */
export function itemKey(item: Pick<GeneratedItem, 'templateId' | 'params'>): string {
  return `${item.templateId}:${canonicalJson(item.params)}`;
}

/**
 * The generator output behind an item, rebuilt deterministically (lesson demos and the property
 * test need `exampleCorrect` and `solution`, which read the output, not the item).
 */
export function itemOutput(item: GeneratedItem): GeneratorOutput {
  return {
    params: item.params,
    vars: item.prompt.vars,
    widget: item.widget,
    answer: item.answer,
    hints: item.hints,
    features: {},
  };
}
