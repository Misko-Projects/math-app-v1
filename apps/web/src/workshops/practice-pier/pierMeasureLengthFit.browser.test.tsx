// measure-length in the Practice Pier (#261): the audit's cases at 800 × 1280 in both age modes, as
// the child meets them. In portrait the widget stacks: the piles above the measure (the guide's hand
// room under them), "take one back" under it, the answer boxes above the keys and Check on a row of
// its own, centred under them. Every screen fits the room (the sweep in pierPortraitFit plays seeds
// 1 to 9; the measure-length block of pierPortraitFitTracking.ts is retired), and here the states
// the issue names: the start, laying by taps with a gap, taking one back, a completed measurement,
// a unit laid at either edge of the zone (whole inside it, a start before the line kept, the scale
// unchanged, in both orientations), units laid by keyboard until the zone is full (none on top of
// another, in both orientations), the longest hint after a miss, a turn of the tablet with a
// partial measurement and a turn with units laid to the zone's ends by taps or a keyboard row
// (those three on every seed the job plays). In an area barely taller than wide the stack stays
// and its units are drawn smaller (never under 22 px for the shortest) until it fits the height.
// The landscape layout is checked unchanged at 960 × 600 and 1280 × 800, and every
// measure-length screen keeps its controls 12 px apart in both orientations (MEA.21's whole-inch
// keys sat 8 px apart).
//
// CI: the portrait describes run in the portrait jobs (their names match FIT_PORTRAIT; the seedless
// one only in the job with seed 1), the landscape one in `stories (fit K)` (its name matches FIT_K's
// "layout fit at").
import {
  checkResponse,
  type LengthUnit,
  lengthIn,
  objectUnits,
  UNIT_SIZE,
} from '@number-island/engine';
import type { GeneratedItem, ItemTemplate, WidgetConfigOf } from '@number-island/shared';
import type { AgeMode } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  checkAfterMiss,
  checkRotation,
  content,
  type FitCase,
  findings,
  itemOf,
  measureScreen,
  PORTRAIT_VIEWPORT,
  pressPadKey,
  renderCase,
  SEEDS,
  settle,
  setupFitHarness,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

type Config = WidgetConfigOf<'measure-length'>;

/** The audit's cases (seed 1), each played in both age modes. */
const AUDIT = [
  'MEA.02.t1',
  'MEA.03.t1',
  'MEA.03.t2',
  'MEA.03.t3',
  'MEA.09.t1',
  'MEA.22.t1',
  'MEA.22.t3',
] as const;
const MODES: readonly AgeMode[] = ['g1-up', 'k'];

const configOf = (item: GeneratedItem) => item.widget as Config;
const root = () => stageEl()?.querySelector<HTMLElement>('.ni-mlen') ?? null;
const rect = (sel: string) => {
  const el = root()?.querySelector(sel);
  if (!el) throw new Error(`no ${sel}`);
  return el.getBoundingClientRect();
};
const midX = (r: DOMRect | { left: number; right: number }) => (r.left + r.right) / 2;

/** The room (the stage's padding box), as the harness measures against. */
function room() {
  const stage = stageEl() as HTMLElement;
  const b = stage.getBoundingClientRect();
  const left = b.left + stage.clientLeft;
  const top = b.top + stage.clientTop;
  return { left, top, right: left + stage.clientWidth, bottom: top + stage.clientHeight };
}

/** The laid units' starts by unit, in unit lengths from the object's start, left to right. */
function laidStarts(): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const row of root()?.querySelectorAll<HTMLElement>('.ni-mlen__row') ?? []) {
    out[row.dataset.track ?? '?'] = [...row.querySelectorAll<HTMLElement>('.ni-mlen__laid')]
      .map((el) => Number(el.dataset.at))
      .sort((a, b) => a - b);
  }
  return out;
}

/**
 * The drawn length of unit `u` (px): the widget publishes its own unit's as `--unit`; two units
 * share one scale, so another unit is drawn in proportion (a shell is two cubes, a stick four).
 */
function drawnPx(c: Config, u: LengthUnit): number {
  const own = Number(root()?.style.getPropertyValue('--unit').replace('px', ''));
  return (own * UNIT_SIZE[u]) / UNIT_SIZE[c.unit];
}

/** One unit's drawn length in its row (px). */
const unitPx = (u: string) => rect(`[data-track="${u}"] .ni-mlen__laid`).width;

/**
 * Lays a unit by taps (the tap-only path, 06 §4): the pile, then the measure where a unit starting
 * `at` unit lengths along the object has its centre.
 */
async function tapLay(templateId: string, unit: LengthUnit, at: number, seed = 1) {
  const pile = root()?.querySelector<HTMLElement>(`.ni-mlen__pile[data-pile="${unit}"]`);
  const pad = root()?.querySelector<HTMLElement>('.ni-mlen__pad');
  const object = root()?.querySelector<HTMLElement>('.ni-mlen__object');
  if (!pile || !pad || !object) throw new Error(`${templateId}: no pile ${unit}`);
  const px = drawnPx(configOf(itemOf({ template: templateId, seed })), unit);
  await userEvent.click(pile);
  const p = pad.getBoundingClientRect();
  const x = object.getBoundingClientRect().left - p.left + (at + 0.5) * px;
  await userEvent.click(pad, { position: { x, y: p.height / 2 } });
  await settle(templateId);
}

/** The units an item lays: its own, and the second of a two-unit item. */
const unitsOf = (c: Config): LengthUnit[] =>
  c.mode === 'two-units' && c.altUnit ? [c.unit, c.altUnit] : [c.unit];

/** Lays a unit by taps with its centre 6 px inside the zone's left or right edge. */
async function tapEdge(templateId: string, u: LengthUnit, edge: 'left' | 'right') {
  const zone = rect('.ni-mlen__measure');
  const pad = root()?.querySelector<HTMLElement>('.ni-mlen__pad') as HTMLElement;
  const p = pad.getBoundingClientRect();
  await userEvent.click(root()?.querySelector(`.ni-mlen__pile[data-pile="${u}"]`) as HTMLElement);
  const x = (edge === 'left' ? zone.left + 6 : zone.right - 6) - p.left;
  await userEvent.click(pad, { position: { x, y: p.height / 2 } });
  await settle(templateId);
}

/**
 * Lays units of `u` by keyboard (Enter on the pile, Enter on the measure: end to end) until two
 * presses in a row lay nothing, at most 40. Leaves focus on the measure.
 */
async function keyFill(templateId: string, u: LengthUnit) {
  let idle = 0;
  for (let press = 0; press < 40 && idle < 2; press += 1) {
    const count = laidStarts()[u]?.length ?? 0;
    root()?.querySelector<HTMLElement>(`.ni-mlen__pile[data-pile="${u}"]`)?.focus();
    await userEvent.keyboard('{Enter}');
    root()?.querySelector<HTMLElement>('.ni-mlen__pad')?.focus();
    await userEvent.keyboard('{Enter}');
    await settle(templateId);
    idle = (laidStarts()[u]?.length ?? 0) === count ? idle + 1 : 0;
  }
}

/** What the scale draws now: one unit's px (`--unit`) and the object's width. */
const scaleNow = () => ({
  unit: root()?.style.getPropertyValue('--unit') ?? '',
  object: Math.round(rect('.ni-mlen__object').width * 100) / 100,
});

/**
 * Each laid unit against the zone and the object's start: drawn where its start is recorded, and
 * whole inside the zone (in landscape a start before the line keeps main's placement, so only its
 * right end is held to the zone there). Returns what is off.
 */
function laidIssues(at: string): string[] {
  const out: string[] = [];
  const zone = rect('.ni-mlen__measure');
  const object = rect('.ni-mlen__object');
  const stacked = root()?.dataset.tall === 'true';
  for (const el of root()?.querySelectorAll<HTMLElement>('.ni-mlen__laid') ?? []) {
    const r = el.getBoundingClientRect();
    const start = Number(el.dataset.at);
    const drawn = (r.left - object.left) / r.width;
    if (Math.abs(drawn - start) > 0.01) out.push(`${at}: drawn at ${drawn}, recorded ${start}`);
    if (r.right > zone.right + 0.5 || (stacked && r.left < zone.left - 0.5)) {
      out.push(
        `${at}: unit at ${start} ${r.left}–${r.right} outside the zone ${zone.left}–${zone.right}`,
      );
    }
  }
  return out;
}

/**
 * At `viewport`, a unit of each kind tapped at the zone's right edge, then the first at its left:
 * the scale (a unit's px, the object's width) stays as it was before any was laid, each unit is
 * whole in the zone and nothing scrolls.
 */
async function edgeTapScaleIssues(
  viewport: string,
  cases: readonly (readonly [string, AgeMode, number])[],
): Promise<string[]> {
  const out: string[] = [];
  for (const [template, mode, seed] of cases) {
    const c: FitCase = { template, seed, mode, viewport };
    const { item } = await renderCase(c);
    const units = unitsOf(configOf(item));
    const before = JSON.stringify(scaleNow());
    for (const [u, edge] of [...units.map((x) => [x, 'right']), [units[0], 'left']] as [
      LengthUnit,
      'left' | 'right',
    ][]) {
      await tapEdge(template, u, edge);
      const at = `${template} ${mode} seed ${seed} at ${viewport}, ${u} at the ${edge} edge`;
      const now = JSON.stringify(scaleNow());
      if (now !== before) out.push(`${at}: the scale ${before} became ${now}`);
      out.push(...laidIssues(at));
      for (const f of findings(measureNow(item, mode))) out.push(`${at}: ${f}`);
    }
  }
  return out;
}

/** Edge taps that must not change the scale: the review's case (MEA.02.t1 seed 6, K) and two units. */
const EDGE_SCALE_CASES = [
  ['MEA.02.t1', 'k', 6],
  ['MEA.02.t1', 'g1-up', 1],
  ['MEA.22.t1', 'k', 4],
  ['MEA.22.t1', 'g1-up', 1],
] as const;

/** What each answer box shows now. */
const typedNow = () =>
  [...(root()?.querySelectorAll('.ni-boxentry__text') ?? [])].map((e) => e.textContent ?? '');

/** Types `digits` into answer box `box` by pointer (the box, then each key). */
async function typeInto(box: number, digits: string) {
  const el = root()?.querySelector<HTMLElement>(`.ni-boxentry__box[data-box="${box}"]`);
  if (!el) throw new Error(`no answer box ${box}`);
  await userEvent.click(el);
  for (const d of digits) await pressPadKey(d);
}

/**
 * The stacked layout as laid out now: each part below the one before (piles, measure or ruler,
 * take one back, boxes, keys, Check), Check and the boxes centred on the keys within 8 px, the
 * content centred in the room within 8 px, and the measure 8+ px inside the room's sides.
 * Returns what is off, in words.
 */
function stackedIssues(): string[] {
  const r = root();
  if (!r) return ['no widget'];
  const issues: string[] = [];
  if (r.dataset.tall !== 'true') issues.push('not stacked (data-tall)');
  const rows = [
    '.ni-mlen__piles',
    r.querySelector('.ni-mlen__measure') ? '.ni-mlen__measure' : '.ni-mlen__on-ruler',
    '.ni-mlen__undo',
    '.ni-boxentry__boxes',
    '.ni-pad',
    '.ni-check',
  ].filter((sel) => r.querySelector(sel));
  for (let i = 1; i < rows.length; i += 1) {
    const above = rect(rows[i - 1] as string);
    const below = rect(rows[i] as string);
    if (below.top < above.bottom - 0.5) issues.push(`${rows[i]} not below ${rows[i - 1]}`);
  }
  const pad = rect('.ni-pad');
  const off = (sel: string) => Math.abs(midX(rect(sel)) - midX(pad));
  if (off('.ni-check') >= 8) issues.push(`Check ${off('.ni-check').toFixed(1)} px off the keys`);
  if (off('.ni-boxentry__boxes') >= 8) issues.push('the boxes off the keys');
  const parts = [...r.querySelectorAll('.ni-mlen__stage, .ni-mlen__answer')].map((e) =>
    e.getBoundingClientRect(),
  );
  const content = {
    left: Math.min(...parts.map((p) => p.left)),
    right: Math.max(...parts.map((p) => p.right)),
  };
  const rm = room();
  if (Math.abs(midX(content) - midX(rm)) >= 8) issues.push('the content off the room centre');
  const measure = r.querySelector('.ni-mlen__measure') ? rect('.ni-mlen__measure') : null;
  if (measure) {
    const margin = Math.min(measure.left - rm.left, rm.right - measure.right);
    if (margin < 8) issues.push(`the measure ${margin.toFixed(1)} px from the room's side`);
  }
  return issues;
}

/** Object and units on one scale: the object is exactly its length in the unit's drawn length. */
function scaleIssues(item: GeneratedItem): string[] {
  const c = configOf(item);
  const issues: string[] = [];
  const object = rect('.ni-mlen__object');
  const laying = c.mode === 'iterate' || (c.mode === 'two-units' && c.tool !== 'ruler');
  if (!laying) return issues;
  const unitLen = drawnPx(c, c.unit);
  if (Math.abs(object.width - c.object.length * unitLen) > 1) {
    issues.push(`object ${object.width} px is not ${c.object.length} × ${unitLen} px`);
  }
  return issues;
}

/** What a child taps on a measure-length screen: keys, pick cards and chips, piles, boxes, Check. */
const CONTROLS = [
  'button',
  '[role="button"]',
  '[role="slider"]',
  '.ni-pick',
  '.ni-pad__key',
  '.ni-boxentry__box',
  '.ni-mlen__pile',
];

/**
 * Pairs of independent controls (neither inside the other) closer than the 12 px gap of 06 §4,
 * by their bounding boxes: the gap is the larger of the horizontal and vertical clearances.
 */
function gapIssues(): string[] {
  const r = root();
  if (!r) return ['no widget'];
  const all = [...r.querySelectorAll<HTMLElement>(CONTROLS.join(', '))];
  const own = all.filter((e) => !all.some((o) => o !== e && o.contains(e)));
  const name = (e: HTMLElement) => e.getAttribute('aria-label') ?? e.textContent?.trim() ?? '?';
  const issues: string[] = [];
  for (let i = 0; i < own.length; i += 1) {
    for (let j = i + 1; j < own.length; j += 1) {
      const a = (own[i] as HTMLElement).getBoundingClientRect();
      const b = (own[j] as HTMLElement).getBoundingClientRect();
      const gap = Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
      if (gap < 12 - 0.5) {
        issues.push(
          `"${name(own[i] as HTMLElement)}" and "${name(own[j] as HTMLElement)}" ${gap.toFixed(1)} px apart`,
        );
      }
    }
  }
  return issues;
}

/** MEA.21's whole-inch keys, when they wrap, in even rows: never one key alone on a row (7 + 1). */
function keyRowIssues(): string[] {
  const rows = new Map<number, number>();
  for (const key of root()?.querySelectorAll('.ni-mlen__wholes .ni-pick') ?? []) {
    const top = Math.round(key.getBoundingClientRect().top);
    rows.set(top, (rows.get(top) ?? 0) + 1);
  }
  const counts = [...rows.values()];
  return counts.length > 1 && Math.max(...counts) - Math.min(...counts) > 1
    ? [`whole-inch keys in uneven rows (${counts.join(' + ')})`]
    : [];
}

/** Every measure-length template, MEA.21 (whole inches and a part) among them. */
const allTemplates = () =>
  Object.values(content.store.graph.templates)
    .filter((t: ItemTemplate) => t.format === 'measure-length')
    .map((t) => t.id)
    .sort();

/** The 12 px gap on every measure-length screen (seed 1) at `viewport` in both modes. */
async function gapsAt(viewport: string): Promise<string[]> {
  expect(allTemplates()).toEqual(expect.arrayContaining(['MEA.21.t1', 'MEA.21.t2']));
  const out: string[] = [];
  for (const mode of MODES) {
    for (const template of allTemplates()) {
      const { m } = await renderCase({ template, seed: 1, mode, viewport });
      for (const f of [...findings(m), ...gapIssues(), ...keyRowIssues()]) {
        out.push(`${template} ${mode}: ${f}`);
      }
    }
  }
  return out;
}

/** How many of unit `u` fit the object (whole: every laying item's units do). */
const fitsOf = (c: Config, u: LengthUnit) =>
  u === c.unit ? objectUnits(c) : (lengthIn(c, u) ?? Number.NaN);

// ---------- portrait (the portrait jobs) ----------

describe.runIf(SEEDS.includes(1))(
  `portrait fit at ${PORTRAIT_VIEWPORT}, measure-length stacked (#261)`,
  () => {
    it.for(MODES)(
      "the audit's cases in %s mode start stacked: everything fits, Check centred under the keys, object and unit on one scale",
      async (mode) => {
        const out: string[] = [];
        for (const template of AUDIT) {
          const c: FitCase = { template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
          const { item, m } = await renderCase(c);
          for (const f of [...findings(m), ...stackedIssues(), ...scaleIssues(item)]) {
            out.push(`${template}: ${f}`);
          }
          // The pictorial units are drawn end to end: each row ends exactly at the object's end.
          if (item.tier === 'pictorial' && configOf(item).mode === 'two-units') {
            const object = rect('.ni-mlen__object');
            for (const row of root()?.querySelectorAll('.ni-mlen__row') ?? []) {
              const last = [...row.querySelectorAll('.ni-mlen__laid')].pop();
              const end = last?.getBoundingClientRect().right ?? 0;
              if (Math.abs(end - object.right) > 1) out.push(`${template}: a row ends off the end`);
            }
          }
        }
        expect(out).toEqual([]);
      },
    );

    it.for([
      ['MEA.02.t1', 'k'],
      ['MEA.22.t1', 'g1-up'],
      ['MEA.22.t1', 'k'],
    ] as const)(
      'laid by taps (%s, %s): a gap kept as laid, one taken back, then the whole measurement; each state fits',
      async ([template, mode]) => {
        const c: FitCase = { template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
        const { item } = await renderCase(c);
        const cfg = configOf(item);
        const units: LengthUnit[] =
          cfg.mode === 'two-units' && cfg.altUnit ? [cfg.unit, cfg.altUnit] : [cfg.unit];
        const fits = (u: LengthUnit) => fitsOf(cfg, u);
        const u0 = units[0] as LengthUnit;
        // The first unit at the start, the second with a gap of about half a unit (the gap
        // misconception, which the checker must see): it stays where it was put, unsnapped.
        await tapLay(template, u0, 0);
        await tapLay(template, u0, 1.5);
        const [first, second] = laidStarts()[u0] ?? [];
        expect(first, 'the first unit at the start').toBe(0);
        expect(Math.abs((second ?? 0) - 1.5), 'the second where it was put').toBeLessThan(0.1);
        expect(findings(measureNow(item, mode)), 'with a gap').toEqual([]);
        // Take one back (the last laid), then lay it end to end.
        const undo = root()?.querySelector<HTMLElement>('.ni-mlen__undo') as HTMLElement;
        await userEvent.click(undo);
        await settle(template);
        expect(laidStarts()[u0]).toEqual([0]);
        expect(findings(measureNow(item, mode)), 'after taking one back').toEqual([]);
        // The whole measurement in every unit, end to end.
        for (const u of units) {
          for (let i = u === u0 ? 1 : 0; i < fits(u); i += 1) await tapLay(template, u, i);
          expect(laidStarts()[u], `${u} laid end to end`).toEqual(
            Array.from({ length: fits(u) }, (_, i) => i),
          );
          // The row ends exactly where the object ends.
          const row = root()?.querySelector(`[data-track="${u}"]`);
          const last = [...(row?.querySelectorAll('.ni-mlen__laid') ?? [])].pop();
          expect(
            Math.abs((last?.getBoundingClientRect().right ?? 0) - rect('.ni-mlen__object').right),
            `the ${u} row ends at the object's end`,
          ).toBeLessThanOrEqual(1);
          expect(unitPx(u)).toBeGreaterThanOrEqual(22);
        }
        for (const [i, u] of units.entries()) await typeInto(i, String(fits(u)));
        expect(findings(measureNow(item, mode)), 'the completed measurement').toEqual([]);
        expect(stackedIssues()).toEqual([]);
      },
    );

    it.for([
      ['MEA.22.t1', 'k'],
      ['MEA.22.t1', 'g1-up'],
      ['MEA.02.t1', 'k'],
    ] as const)(
      'a unit tapped at either edge of the zone (%s, %s) lies whole inside it, drawn where it was recorded; one before the start line stays before it; nothing scrolls',
      async ([template, mode]) => {
        const c: FitCase = { template, seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
        const cfg = configOf(itemOf(c));
        const units: LengthUnit[] =
          cfg.mode === 'two-units' && cfg.altUnit ? [cfg.unit, cfg.altUnit] : [cfg.unit];
        const out: string[] = [];
        for (const u of units) {
          for (const edge of ['left', 'right'] as const) {
            const { item } = await renderCase(c);
            const zone = rect('.ni-mlen__measure');
            const pad = root()?.querySelector<HTMLElement>('.ni-mlen__pad') as HTMLElement;
            const p = pad.getBoundingClientRect();
            await userEvent.click(
              root()?.querySelector(`.ni-mlen__pile[data-pile="${u}"]`) as HTMLElement,
            );
            // 6 px inside the dashed zone's edge: the unit's centre would be there.
            const x = (edge === 'left' ? zone.left + 6 : zone.right - 6) - p.left;
            await userEvent.click(pad, { position: { x, y: p.height / 2 } });
            await settle(template);
            const at = `${u} at the ${edge} edge`;
            const laid = root()?.querySelector<HTMLElement>(`[data-track="${u}"] .ni-mlen__laid`);
            if (!laid) {
              out.push(`${at}: not laid`);
              continue;
            }
            const r = laid.getBoundingClientRect();
            if (r.left < zone.left - 0.5 || r.right > zone.right + 0.5) {
              out.push(`${at}: ${r.left}–${r.right} outside the zone ${zone.left}–${zone.right}`);
            }
            // Drawn where the answer records it: its start, in unit lengths from the object's.
            const start = Number(laid.dataset.at);
            const drawn = (r.left - rect('.ni-mlen__object').left) / r.width;
            if (Math.abs(drawn - start) > 0.01)
              out.push(`${at}: drawn at ${drawn}, recorded ${start}`);
            // Before the start line, past the snap (a quarter unit): the overlap the checker sees.
            if (edge === 'left' && start > -0.25)
              out.push(`${at}: start ${start} not before the line`);
            for (const f of findings(measureNow(item, mode))) out.push(`${at}: ${f}`);
          }
        }
        expect(out).toEqual([]);
      },
    );

    it.for([
      ['MEA.22.t1', 'k', 4, PORTRAIT_VIEWPORT],
      ['MEA.22.t1', 'g1-up', 1, PORTRAIT_VIEWPORT],
      ['MEA.02.t1', 'k', 1, PORTRAIT_VIEWPORT],
      ['MEA.02.t1', 'k', 1, '1280x800'],
      ['MEA.02.t1', 'g1-up', 6, '960x600'],
    ] as const)(
      'by keyboard (%s, %s, seed %s, at %s), units go end to end until the zone is full; more presses lay nothing on top',
      async ([template, mode, seed, viewport]) => {
        const c: FitCase = { template, seed, mode, viewport };
        const { item } = await renderCase(c);
        const before = JSON.stringify(scaleNow());
        const out: string[] = [];
        for (const u of unitsOf(configOf(item))) {
          await keyFill(template, u);
          const now = JSON.stringify(scaleNow());
          if (now !== before) out.push(`${u}: the scale ${before} became ${now}`);
          const starts = laidStarts()[u] ?? [];
          if (starts.length < 2) out.push(`${u}: only ${starts.length} laid`);
          starts.forEach((s, i) => {
            if (s !== i) out.push(`${u}: unit ${i} at ${s}, not end to end`);
          });
          const zone = rect('.ni-mlen__measure');
          for (const el of root()?.querySelectorAll<HTMLElement>(
            `[data-track="${u}"] .ni-mlen__laid`,
          ) ?? []) {
            const r = el.getBoundingClientRect();
            if (r.left < zone.left - 0.5 || r.right > zone.right + 0.5)
              out.push(`${u}: a unit outside the zone`);
          }
        }
        for (const f of findings(measureNow(item, mode))) out.push(f);
        expect(out).toEqual([]);
      },
    );

    it("a unit tapped at an edge of the zone leaves the scale as it was (a unit's px, the object's width) and lies whole in the zone", async () => {
      expect(await edgeTapScaleIssues(PORTRAIT_VIEWPORT, EDGE_SCALE_CASES)).toEqual([]);
    });

    it.for(['960x1094', '900x1050', '810x1080'])(
      'an area barely taller than wide (%s, K): the stack stays, its units drawn smaller until it fits the height, and everything fits',
      async (viewport) => {
        const out: string[] = [];
        for (const template of ['MEA.22.t1', 'MEA.03.t1', 'MEA.02.t1', 'MEA.09.t1']) {
          const { m } = await renderCase({ template, seed: 1, mode: 'k', viewport });
          for (const f of findings(m)) out.push(`${template}: ${f}`);
          const el = root();
          if (el?.dataset.tall !== 'true') out.push(`${template}: not stacked`);
          const r = el?.getBoundingClientRect();
          const rm = room();
          if (r && r.bottom > rm.bottom + 0.5)
            out.push(`${template}: the widget runs past the room`);
        }
        expect(out).toEqual([]);
      },
    );

    it.for(MODES)(
      'pictorial, stacked (%s): the drawn units take the measure’s width, with no room kept past their end, and everything fits',
      async (mode) => {
        // Every template whose seed-1 item draws its units (pictorial, laying): MEA.22.t3 at least.
        const drawn = allTemplates().filter((id) => {
          const item = itemOf({ template: id, seed: 1 });
          const c = configOf(item);
          const laying = c.mode === 'iterate' || (c.mode === 'two-units' && c.tool !== 'ruler');
          return item.tier === 'pictorial' && laying;
        });
        expect(drawn).toContain('MEA.22.t3');
        // Seed 1, and the seed (of 1 to 60) with the shortest object: a short picture is drawn at
        // the 120 px cap and must not keep the drop zone's extra width (#261 review round 7).
        const cubesOf = (s: number) => {
          const c = configOf(itemOf({ template: 'MEA.22.t3', seed: s }));
          return objectUnits(c) * UNIT_SIZE[c.unit];
        };
        let shortest = 1;
        for (let s = 2; s <= 60; s += 1) if (cubesOf(s) < cubesOf(shortest)) shortest = s;
        const out: string[] = [];
        for (const [template, seed] of [
          ...drawn.map((id) => [id, 1] as const),
          ['MEA.22.t3', shortest] as const,
        ]) {
          const at = `${template} seed ${seed}`;
          const { m } = await renderCase({ template, seed, mode, viewport: PORTRAIT_VIEWPORT });
          for (const f of findings(m)) out.push(`${at}: ${f}`);
          const zone = rect('.ni-mlen__measure');
          const object = rect('.ni-mlen__object');
          const rm = room();
          // Main kept a unit's length spare past the end: seed 1's object took 414 px of the
          // 746 px room (55 %). Now it takes the measure's width.
          if (seed === 1 && object.width < 0.8 * (rm.right - rm.left)) {
            out.push(`${at}: the object takes ${Math.round(object.width)} px`);
          }
          // The zone ends with the drawn units: only its 14 px right padding is past them.
          const end = Math.max(
            ...[...(root()?.querySelectorAll('.ni-mlen__laid') ?? [])].map(
              (u) => u.getBoundingClientRect().right,
            ),
          );
          if (Math.abs(zone.right - end - 14) > 1) {
            out.push(`${at}: ${Math.round(zone.right - end)} px of the zone past the drawn units`);
          }
          if (Math.abs(midX(zone) - midX(rm)) > 8) {
            out.push(`${at}: the picture is ${Math.round(midX(zone) - midX(rm))} px off centre`);
          }
        }
        expect(out).toEqual([]);
      },
    );

    it("every measure-length screen in both modes keeps its controls 12+ px apart: MEA.21's whole-inch keys (in even rows) and part chips, piles, keys and Check", async () => {
      expect(await gapsAt(PORTRAIT_VIEWPORT)).toEqual([]);
    });

    it('tap-only play: no measure-length template draws the sliding ruler (its only touch path is a drag), on seeds 1 to 9', () => {
      expect(allTemplates().length).toBeGreaterThan(10);
      const sliding: string[] = [];
      for (const id of allTemplates()) {
        for (let seed = 1; seed <= 9; seed += 1) {
          const item = itemOf({ template: id, seed });
          // The widget slides its ruler on the concrete tier of `read` (MeasureLengthWidget
          // `rulerAdjustable`); every other measure-length screen is played by taps or keys.
          if (item.tier === 'concrete' && configOf(item).mode === 'read') {
            sliding.push(`${id} seed ${seed}`);
          }
        }
      }
      expect(sliding).toEqual([]);
    });
  },
);

/** The screen as laid out now, measured (after an action on the current item). */
function measureNow(item: GeneratedItem, mode: AgeMode) {
  return measureScreen(stageEl(), item, mode);
}

// ---------- portrait, on every seed the job plays (the portrait jobs, three seeds each) ----------

describe(`portrait fit at ${PORTRAIT_VIEWPORT}, measure-length after a miss and a turn of the tablet (#261)`, () => {
  it.for(MODES)(
    "the longest hint after a miss, the audit's cases in %s mode: the wrong try kept, the line whole, nothing scrolls",
    async (mode) => {
      const out: string[] = [];
      for (const seed of SEEDS) {
        for (const template of AUDIT) {
          const c: FitCase = { template, seed, mode, viewport: PORTRAIT_VIEWPORT };
          const at = `${template} seed ${seed}`;
          // A wrong try in every box: 99 where two digits are allowed (no laying item measures
          // 99), 9 on a ruler pad of one digit (no shipped ruler object is 9 long).
          let typedTry: string[] = [];
          const { item, bubble, m, response } = await checkAfterMiss(c, async () => {
            const boxes = root()?.querySelectorAll('.ni-boxentry__box').length ?? 0;
            for (let i = 0; i < boxes; i += 1) await typeInto(i, '99');
            typedTry = typedNow();
          });
          if (!response || checkResponse(item, response).correct) {
            out.push(`${at}: Check did not send a wrong try`);
          }
          for (const f of [...findings(m), ...stackedIssues()]) out.push(`${at}: ${f}`);
          if (!document.querySelector('[data-look-again="true"]')) out.push(`${at}: no cue`);
          if (bubble?.clippedPx || bubble?.wordsClippedPx) out.push(`${at}: line clipped`);
          if (bubble && bubble.text !== '' && bubble.text !== bubble.expected) {
            out.push(`${at}: the bubble says "${bubble.text}"`);
          }
          if (typedTry.length === 0 || typedTry.includes('?')) out.push(`${at}: nothing typed`);
          if (JSON.stringify(typedNow()) !== JSON.stringify(typedTry)) {
            out.push(`${at}: the wrong try was not kept`);
          }
        }
      }
      expect(out).toEqual([]);
    },
  );

  it.for([
    ['MEA.22.t1', 'k'],
    ['MEA.02.t1', 'g1-up'],
    ['MEA.03.t3', 'k'],
  ] as const)(
    'a turn of the tablet with a partial measurement (%s, %s): the units where they were laid, the typed digit and focus kept; each orientation fits',
    async ([template, mode]) => {
      for (const seed of SEEDS) {
        const item = itemOf({ template, seed });
        const laying = configOf(item).mode !== 'read';
        let before: Record<string, number[]> = {};
        const at: string[] = [];
        const { lost, m } = await checkRotation(
          { template, seed, mode },
          async () => {
            if (laying) {
              const u = configOf(item).unit;
              await tapLay(template, u, 0, seed);
              await tapLay(template, u, 1.5, seed);
            }
            before = laidStarts();
            await pressPadKey('7');
          },
          {
            // Reads only: where each laid unit starts, in unit lengths, in each orientation.
            each: (viewport) => {
              at.push(`${viewport} ${JSON.stringify(laidStarts())}`);
            },
          },
        );
        expect(lost, `seed ${seed}`).toEqual([]);
        for (const line of at)
          expect(line.split(' ')[1], `seed ${seed}`).toBe(JSON.stringify(before));
        if (laying) {
          // Two units laid, the second with its gap (the starts are compared exactly above).
          const starts = Object.values(before).flat();
          expect(starts[0], `seed ${seed}`).toBe(0);
          expect(Math.abs((starts[1] ?? 0) - 1.5), `seed ${seed}`).toBeLessThan(0.1);
        }
        for (const { viewport, m: each } of m) {
          expect(findings(each), `seed ${seed} ${viewport}`).toEqual([]);
        }
        expect(root()?.querySelector('.ni-boxentry__text')?.textContent, `seed ${seed}`).toBe('7');
      }
    },
  );

  it.for([
    ['MEA.22.t1', 'k', '1280x800', 'edge taps'],
    ['MEA.22.t1', 'g1-up', '1280x800', 'edge taps'],
    ['MEA.02.t1', 'k', '1280x800', 'edge taps'],
    ['MEA.22.t1', 'k', PORTRAIT_VIEWPORT, 'edge taps'],
    ['MEA.02.t1', 'g1-up', PORTRAIT_VIEWPORT, 'edge taps'],
    ['MEA.02.t1', 'k', '1280x800', 'a keyboard row'],
    ['MEA.02.t1', 'g1-up', '1280x800', 'a keyboard row'],
    ['MEA.22.t1', 'k', '1280x800', 'a keyboard row'],
  ] as const)(
    'units laid to the zone’s ends (%s, %s, laid at %s by %s), then a turn of the tablet: each start kept, each unit whole in the zone, nothing scrolls',
    async ([template, mode, from, how]) => {
      const to = from === PORTRAIT_VIEWPORT ? '1280x800' : PORTRAIT_VIEWPORT;
      const out: string[] = [];
      for (const seed of SEEDS) {
        const units = unitsOf(configOf(itemOf({ template, seed })));
        let before: Record<string, number[]> = {};
        const { lost, m } = await checkRotation(
          { template, seed, mode },
          async () => {
            if (how === 'edge taps') {
              // Each unit tapped 6 px inside the zone's right edge, the first also at its left.
              await tapEdge(template, units[0] as LengthUnit, 'left');
              for (const u of units) await tapEdge(template, u, 'right');
            } else {
              // Each unit laid end to end by keyboard until its row is full.
              for (const u of units) await keyFill(template, u);
            }
            before = laidStarts();
            await pressPadKey('7');
          },
          {
            from,
            to,
            // Reads only: the starts, and each unit against the zone and the object's start.
            each: (viewport) => {
              const at = `seed ${seed} at ${viewport}`;
              if (JSON.stringify(laidStarts()) !== JSON.stringify(before)) {
                out.push(
                  `${at}: starts ${JSON.stringify(laidStarts())}, laid ${JSON.stringify(before)}`,
                );
              }
              out.push(...laidIssues(at));
            },
          },
        );
        for (const l of lost) out.push(`seed ${seed}: ${l}`);
        const laid = Object.values(before).flat().length;
        if (how === 'edge taps' ? laid !== units.length + 1 : laid < 2 * units.length) {
          out.push(`seed ${seed}: laid ${JSON.stringify(before)}`);
        }
        for (const { viewport, m: each } of m) {
          for (const f of findings(each)) out.push(`seed ${seed} at ${viewport}: ${f}`);
        }
      }
      expect(out).toEqual([]);
    },
  );
});

// ---------- landscape (`stories (fit K)`) ----------

describe.runIf(SEEDS.includes(1))(
  "measure-length layout fit at 960x600, 1024x768 and 1280x800, the audit's cases unchanged, controls 12 px apart (#261)",
  () => {
    // MEA.21's whole-inch keys sat 8 px apart, and 2 px from the part chips at 960 × 600.
    it.for(['960x600', '1024x768', '1280x800'] as const)(
      "at %s, every measure-length screen in both modes fits and keeps its controls 12+ px apart: MEA.21's whole-inch keys and part chips, piles, keys and Check",
      async (viewport) => {
        expect(await gapsAt(viewport)).toEqual([]);
      },
    );

    it.for(['960x600', '1280x800'] as const)(
      "at %s, a unit tapped at an edge of the zone leaves the scale as it was (a unit's px, the object's width); past the start it lies whole in the zone",
      async (viewport) => {
        expect(await edgeTapScaleIssues(viewport, EDGE_SCALE_CASES)).toEqual([]);
      },
    );

    it('a unit laid to end exactly at the zone’s end leaves the scale as it was (a 10-unit vine in a 915 px area, K: 60 px a unit, 663 px of track)', async () => {
      // The review's case: the start that ends the unit exactly at the track's end divides back to
      // just under 60 in binary floating point unless the scale allows for it.
      const seed = Array.from({ length: 60 }, (_, i) => i + 1).find(
        (s) => objectUnits(configOf(itemOf({ template: 'MEA.02.t1', seed: s }))) === 10,
      );
      expect(seed, 'a MEA.02.t1 seed with a 10-unit object').toBeDefined();
      expect(await edgeTapScaleIssues('1017x800', [['MEA.02.t1', 'k', seed as number]])).toEqual(
        [],
      );
    });

    it.for(['960x600', '1280x800'] as const)(
      'at %s in both modes: the piles beside the measure, Check beside the keys, everything fits',
      async (viewport) => {
        const out: string[] = [];
        for (const mode of MODES) {
          for (const template of AUDIT) {
            const { item, m } = await renderCase({ template, seed: 1, mode, viewport });
            const at = `${template} ${mode}`;
            for (const f of [...findings(m), ...scaleIssues(item)]) out.push(`${at}: ${f}`);
            const r = root();
            if (r?.dataset.tall) out.push(`${at}: stacked in landscape`);
            const check = rect('.ni-check');
            const pad = rect('.ni-pad');
            if (check.left < pad.right) out.push(`${at}: Check not beside the keys`);
            const pile = r?.querySelector('.ni-mlen__pile');
            if (pile && pile.getBoundingClientRect().right > rect('.ni-mlen__measure').left) {
              out.push(`${at}: the piles not beside the measure`);
            }
          }
        }
        expect(out).toEqual([]);
      },
    );
  },
);
