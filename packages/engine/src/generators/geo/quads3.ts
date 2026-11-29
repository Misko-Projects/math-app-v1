// geo.identify `set: quads3` (03 §5.6; GEO.13 and GEO.14, grade 3): quadrilaterals drawn as exact
// forms (`QUAD_GEOMETRY`) with their equal-side ticks and square-corner boxes always on. A card's
// props are read off its drawing (`quadAttributes`), so what a card is said to have is what it is
// drawn with, in every turn.
//
// - find-all, `rule: kind`: "Tap every square / rectangle / rhombus". With `withSquare` (GEO.14) a
//   square is always among the hits for rectangle and rhombus (a square is both); without it
//   (GEO.13) a rectangle or rhombus item draws no square at all, so the family question is not
//   asked before GEO.14 teaches it. A square item's hits are squares.
// - sort, `rule: square-corners` or `equal-sides`: two bins by the attribute (GEO.13.t1).
// - sort, `rule: family`: three exclusive bins "only a rectangle", "only a rhombus" and "both"
//   (GEO.14.t3).
// - numeral-pick, `rule: kind` with `withSquare`: "Which shape is a rectangle / rhombus?" among
//   four pictures where the only one that is, is a square (GEO.14.t4).
//
// Turns (`nonPrototypical`) keep the marks on the shape; `sizes` draws find-all cards at 0.85, 1
// or 1.15 (only there: a sort card is too small to shrink, 03 §5.6 As built).

import {
  QUAD_FORMS,
  QUAD_GEOMETRY,
  type QuadForm,
  quadAttributes,
  quadMarks,
  type ShapeCard,
  type SortRule,
  type WidgetAction,
} from '@number-island/shared';
import type { Rng } from '../../rng';
import { asNum, asStr, type PartialOutput } from '../common';

/** Turns a card can be drawn at (45 and 135: a square stands on a corner, the "diamond"). */
export const QUAD_TURNS = [20, 45, 135, 160, 250, 300] as const;
/** Find-all sizes for the size misconception (`sizes`). */
export const QUAD_SCALES = [0.85, 1, 1.15] as const;
/** The light felts that hold plain-ink marks at 4.3:1 or better (ShapeView COLOR). */
export const QUAD_COLORS = ['yellow', 'green', 'orange', 'tan'] as const;

export const QUAD_RULES = ['kind', 'square-corners', 'equal-sides', 'family'] as const;
export const QUAD_KINDS = ['square', 'rectangle', 'rhombus'] as const;
type QuadKind = (typeof QUAD_KINDS)[number];

/** Find-all: 6 cards (two rows of three at the smallest area); sorts: 4 big cards (bigCards). */
export const QUAD_PICK_CARDS = 6;
export const QUAD_SORT_CARDS = 4;

const ATTR = Object.fromEntries(QUAD_FORMS.map((f) => [f, quadAttributes(f)])) as Record<
  QuadForm,
  ReturnType<typeof quadAttributes>
>;

export const isRectangle = (f: QuadForm) => ATTR[f].rightAngles === 4;
export const isRhombus = (f: QuadForm) => ATTR[f].equalSides;
export const isSquareForm = (f: QuadForm) => isRectangle(f) && isRhombus(f);

/** Whether a form is a hit for "Tap every <kind>" (a square is a rectangle and a rhombus). */
export function formIs(f: QuadForm, kind: QuadKind): boolean {
  if (kind === 'square') return isSquareForm(f);
  return kind === 'rectangle' ? isRectangle(f) : isRhombus(f);
}

/** The forms an item can draw: the 70° rhombus (the nearly square one) only with `nearMiss`. */
function poolOf(nearMiss: boolean): QuadForm[] {
  return QUAD_FORMS.filter((f) => nearMiss || f !== 'rhombus-70');
}

export function quadCard(
  id: string,
  form: QuadForm,
  rng: Rng,
  opts: { turned: boolean; sizes: boolean },
): ShapeCard {
  const a = ATTR[form];
  return {
    id,
    shape: a.kind,
    form,
    props: {
      sides: 4,
      corners: 4,
      rightAngles: a.rightAngles,
      equalSides: a.equalSides,
      parallelPairs: a.parallelPairs,
      curved: false,
      closed: true,
      solid: false,
    },
    rotationDeg: opts.turned && rng.int(0, 2) > 0 ? rng.pick(QUAD_TURNS) : 0,
    // Sizes vary only on the forms a size item asks about (squares, rectangles, rhombuses): a
    // smaller kite would bring its two short-side ticks within 3 px (PR #161 evidence review).
    scale: opts.sizes && (a.rightAngles === 4 || a.equalSides) ? rng.pick(QUAD_SCALES) : 1,
    color: rng.pick(QUAD_COLORS),
  };
}

/** n forms from a pool, each used once before any repeats. */
function drawForms(rng: Rng, pool: readonly QuadForm[], n: number): QuadForm[] {
  const out: QuadForm[] = [];
  let bag: QuadForm[] = [];
  while (out.length < n) {
    if (bag.length === 0) bag = rng.shuffle(pool);
    out.push(bag.pop() as QuadForm);
  }
  return out;
}

const binRule = (rightAngles: number | null, equalSides: boolean | null): SortRule => {
  const parts: SortRule[] = [];
  if (rightAngles !== null) parts.push({ prop: 'rightAngles', op: '==', value: rightAngles });
  if (equalSides !== null) parts.push({ prop: 'equalSides', op: '==', value: equalSides });
  return parts.length === 1 ? (parts[0] as SortRule) : { all: parts };
};

/** The three family bins (GEO.14.t3), in order. Exclusive: a square fits only "Both". */
export const FAMILY_BINS = [
  { id: 'rect', label: 'gen.geo.quads.bin.rect-only', rule: binRule(4, false) },
  { id: 'rhombus', label: 'gen.geo.quads.bin.rhombus-only', rule: binRule(0, true) },
  { id: 'both', label: 'gen.geo.quads.bin.both', rule: binRule(4, true) },
] as const;

function attributeBins(rule: 'square-corners' | 'equal-sides') {
  return rule === 'square-corners'
    ? [
        { id: 'yes', label: 'gen.geo.quads.bin.square-corners', rule: binRule(4, null) },
        { id: 'no', label: 'gen.geo.quads.bin.no-square-corners', rule: binRule(0, null) },
      ]
    : [
        { id: 'yes', label: 'gen.geo.quads.bin.equal-sides', rule: binRule(null, true) },
        { id: 'no', label: 'gen.geo.quads.bin.unequal-sides', rule: binRule(null, false) },
      ];
}

/** The narration key that names a form by its marks (ShapeSortWidget cardSpeech, options). */
export function quadSpeechKey(form: QuadForm): string {
  const m = quadMarks(QUAD_GEOMETRY[form].points);
  return `ui.ssort.quad.${m.pattern}.${m.squareCorners.length === 4 ? 'square' : 'none'}`;
}

/** Options of a GEO.14.t4 pick: one square and three shapes that are not the kind. */
export const QUAD_PICK_OPTIONS = 4;

export function quadsAccepts(p: Record<string, unknown>, format: string): boolean {
  const rule = asStr(p.rule as string, 'kind');
  if (format === 'numeral-pick') {
    const kind = asStr(p.kind as string, '');
    return (
      rule === 'kind' &&
      p.withSquare === true &&
      p.sizes !== true &&
      (kind === 'rectangle' || kind === 'rhombus')
    );
  }
  if (format !== 'shape-sort') return false;
  const mode = asStr(p.mode as string, 'find-all');
  if (!(QUAD_RULES as readonly string[]).includes(rule)) return false;
  if (mode === 'find-all' && (rule === 'square-corners' || rule === 'equal-sides')) {
    const hits = asNum(p.hits as number, 2);
    return hits >= 1 && hits <= 3 && p.withSquare !== true;
  }
  if (rule === 'kind') {
    const hits = asNum(p.hits as number, 2);
    return (
      mode === 'find-all' &&
      (QUAD_KINDS as readonly string[]).includes(asStr(p.kind as string, '')) &&
      hits >= (p.withSquare === true ? 2 : 1) &&
      hits <= 3
    );
  }
  return mode === 'sort' && p.sizes !== true;
}

export interface QuadsBuilt {
  widget: PartialOutput['widget'];
  answer: PartialOutput['answer'];
  vars: Record<string, string | number>;
  math: Record<string, number>;
  highlight: WidgetAction[];
}

export function buildQuads(p: Record<string, unknown>, rng: Rng, format: string): QuadsBuilt {
  const rule = asStr(p.rule as string, 'kind');
  const nearMiss = p.nearMiss === true;
  const opts = { turned: p.nonPrototypical === true, sizes: p.sizes === true };
  const c = rng.fork('cards');
  const layout = rng.fork('layout');
  const pool = poolOf(nearMiss);
  const math: Record<string, number> = {
    solids: 0,
    categories: 0,
    nonPrototypical: opts.turned || opts.sizes ? 1 : 0,
    nearMiss: nearMiss ? 1 : 0,
  };
  const withIds = (forms: QuadForm[]) =>
    forms.map((f, i) => ({ id: `c${i}`, card: quadCard(`c${i}`, f, c, opts) }));

  if (format === 'numeral-pick') {
    const kind = asStr(p.kind as string, 'rectangle') as QuadKind;
    // The square is the only option that is the kind: every other option is not one.
    const no = pool.filter((f) => !formIs(f, kind));
    const forms = layout.shuffle([
      'square' as QuadForm,
      ...drawForms(c, no, QUAD_PICK_OPTIONS - 1),
    ]);
    const options = forms.map((f, i) => {
      const card = quadCard(`o${i}`, f, c, opts);
      return {
        id: `o${i}`,
        stimulus: { kind: 'shape' as const, shapes: [card] },
        speak: quadSpeechKey(f),
        vars: { n: i + 1 },
      };
    });
    const answer = options[forms.indexOf('square')]?.id ?? 'o0';
    return {
      widget: { format: 'numeral-pick', stimulus: { kind: 'none' }, options, layout: 'row' },
      answer: { kind: 'choice', id: answer },
      vars: { kind, one: 1 },
      math,
      highlight: [],
    };
  }

  if (rule === 'kind') {
    const kind = asStr(p.kind as string, 'square') as QuadKind;
    const withSquare = p.withSquare === true && kind !== 'square';
    const hits = asNum(p.hits as number, 2);
    // Without the family question, a rectangle or rhombus item has no square on the board.
    const usable = pool.filter((f) => withSquare || kind === 'square' || !isSquareForm(f));
    const yes = usable.filter((f) => formIs(f, kind));
    const no = usable.filter((f) => !formIs(f, kind));
    // A square is always a hit with withSquare, and never the only one: a rectangle or rhombus
    // that is not a square joins it (so the family question is asked alongside the plain one).
    const hitForms = withSquare
      ? [
          'square' as QuadForm,
          ...drawForms(
            c,
            yes.filter((f) => !isSquareForm(f)),
            hits - 1,
          ),
        ]
      : drawForms(c, yes, hits);
    const forms = layout.shuffle([
      ...hitForms,
      ...drawForms(c, no, QUAD_PICK_CARDS - hitForms.length),
    ]);
    const cards = withIds(forms);
    const ids = cards.filter((x) => formIs(x.card.form as QuadForm, kind)).map((x) => x.id);
    math.cards = QUAD_PICK_CARDS - 4;
    return {
      widget: { format: 'shape-sort', cards, bins: null, mode: 'find-all' },
      answer: { kind: 'state', checker: 'select.exactSet', target: { ids } },
      vars: { kind, one: 1 },
      math,
      highlight: [],
    };
  }

  if (asStr(p.mode as string, 'find-all') === 'find-all') {
    // GEO.13.t1: "Tap every shape with 4 square corners" / "with all 4 sides the same length".
    // Always the near miss as a non-hit: the 70° rhombus (corners), the 3:2 rectangle (sides).
    const has = (f: QuadForm) => (rule === 'square-corners' ? isRectangle(f) : isRhombus(f));
    const near: QuadForm = rule === 'square-corners' ? 'rhombus-70' : 'rect-3-2';
    const hits = asNum(p.hits as number, 2);
    const all = QUAD_FORMS.filter((f) => f !== near);
    const hitForms = drawForms(
      c,
      all.filter((f) => has(f)),
      hits,
    );
    const rest = drawForms(
      c,
      all.filter((f) => !has(f)),
      QUAD_PICK_CARDS - hits - 1,
    );
    const forms = layout.shuffle([...hitForms, near, ...rest]);
    const cards = withIds(forms);
    const ids = cards.filter((x) => has(x.card.form as QuadForm)).map((x) => x.id);
    math.cards = QUAD_PICK_CARDS - 4;
    math.nearMiss = 1;
    return {
      widget: { format: 'shape-sort', cards, bins: null, mode: 'find-all' },
      answer: { kind: 'state', checker: 'select.exactSet', target: { ids } },
      vars: { attr: rule, one: 1 },
      math,
      highlight: [],
    };
  }

  const bins =
    rule === 'family'
      ? FAMILY_BINS.map((b) => ({ ...b }))
      : attributeBins(rule as 'square-corners' | 'equal-sides');
  const fits = (f: QuadForm, b: { rule: SortRule }) => {
    const a = ATTR[f];
    const r = b.rule;
    const ok = (x: SortRule): boolean =>
      'all' in x
        ? x.all.every(ok)
        : 'any' in x
          ? x.any.some(ok)
          : (x.prop === 'rightAngles' ? a.rightAngles : a.equalSides) === x.value;
    return ok(r);
  };
  // Every bin gets a card; family sorts draw only rectangles, rhombuses and squares (each card
  // fits exactly one bin), attribute sorts draw from every form.
  const familyPool = pool.filter((f) => isRectangle(f) || isRhombus(f));
  const usable = rule === 'family' ? familyPool : pool;
  const first = bins.map((b) => c.pick(usable.filter((f) => fits(f, b))));
  const forms = layout.shuffle([...first, ...drawForms(c, usable, QUAD_SORT_CARDS - first.length)]);
  const cards = withIds(forms);
  math.cards = QUAD_SORT_CARDS - 4;
  math['bins.over2'] = bins.length - 2;
  return {
    widget: {
      format: 'shape-sort',
      cards,
      bins: bins.map((b) => ({ id: b.id, label: b.label, rule: b.rule })),
      mode: 'sort',
      bigCards: true,
    },
    answer: {
      kind: 'state',
      checker: 'sort.byRule',
      target: {
        cards: cards.map((x) => ({ id: x.id, props: { shape: x.card.shape, ...x.card.props } })),
        bins: bins.map((b) => ({ id: b.id, rule: b.rule })),
      },
    },
    vars: { one: 1 },
    math,
    highlight: [],
  };
}

/** The worked line for a card: why it fits (find-all) or which bin it goes in (sorts). */
export function quadStepKey(form: QuadForm, rule: string, kind: string): string {
  if (rule === 'kind') {
    if (isSquareForm(form) && kind !== 'square') return `gen.geo.quads.fits.square-${kind}`;
    return `gen.geo.quads.fits.${kind}`;
  }
  if (rule === 'family') {
    if (isSquareForm(form)) return 'gen.geo.quads.goes.both';
    return isRectangle(form) ? 'gen.geo.quads.goes.rect-only' : 'gen.geo.quads.goes.rhombus-only';
  }
  if (rule === 'square-corners')
    return isRectangle(form) ? 'gen.geo.quads.goes.corners' : 'gen.geo.quads.goes.no-corners';
  return isRhombus(form) ? 'gen.geo.quads.goes.equal' : 'gen.geo.quads.goes.unequal';
}

export const QUADS_NARRATION = [
  // GEO.13.t1's {attr|word} phrases (V16 requires them; PR #161 review R3).
  'word.square-corners',
  'word.equal-sides',
  'gen.geo.quads.look',
  'gen.geo.quads.fits.square',
  'gen.geo.quads.fits.rectangle',
  'gen.geo.quads.fits.rhombus',
  'gen.geo.quads.fits.square-rectangle',
  'gen.geo.quads.fits.square-rhombus',
  'gen.geo.quads.goes.both',
  'gen.geo.quads.goes.rect-only',
  'gen.geo.quads.goes.rhombus-only',
  'gen.geo.quads.goes.corners',
  'gen.geo.quads.goes.no-corners',
  'gen.geo.quads.goes.equal',
  'gen.geo.quads.goes.unequal',
  'gen.geo.quads.bin.rect-only',
  'gen.geo.quads.bin.rhombus-only',
  'gen.geo.quads.bin.both',
  'gen.geo.quads.bin.square-corners',
  'gen.geo.quads.bin.no-square-corners',
  'gen.geo.quads.bin.equal-sides',
  'gen.geo.quads.bin.unequal-sides',
];
