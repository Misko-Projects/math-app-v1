// K02 slice 6e (#17) misconception rules for the grade 3 quadrilaterals (geo.identify `quads3`,
// GEO.13 and GEO.14; 03 §7.2). All answer rules over the shape-sort state.
// - MC.square-not-rectangle: "Tap every rectangle" with every square left out (and everything else
//   right), or a square sorted into "Rhombus, not rectangle".
// - MC.square-not-rhombus: the same for "Tap every rhombus", or a square in "Rectangle, not
//   rhombus".
// - MC.turned-square-diamond: a square standing on a corner (turned 45° or 135°) left out of a
//   find-all it belongs to while everything else is right, or sorted into "no square corners".
// - MC.shape-by-turn-or-size: a turned or resized hit left out while every upright, full-size hit
//   is picked (a find-all with turns or sizes; a square on its corner is the rule above).
// - MC.rectangle-called-rhombus: a rectangle (not a square) sorted into "Rhombus, not rectangle"
//   or "Both".
// - MC.rhombus-called-rectangle: a rhombus (not a square) sorted into "Rectangle, not rhombus" or
//   "Both", or picked in "Tap every rectangle".

import type { GeneratedItem, QuadForm, ResponseValue, ShapeCard } from '@number-island/shared';
import { isRectangle, isRhombus, isSquareForm } from '../../generators/geo/quads3';
import type { MisconceptionRule } from '../rules';

interface QuadItem {
  rule: string;
  kind: string;
  cards: { id: string; card: ShapeCard; form: QuadForm }[];
  hits: string[];
}

function quadItem(item: GeneratedItem): QuadItem | null {
  const w = item.widget;
  if (item.params.set !== 'quads3' || w.format !== 'shape-sort') return null;
  const cards = w.cards.flatMap((x) =>
    !('kind' in x.card) && x.card.form ? [{ id: x.id, card: x.card, form: x.card.form }] : [],
  );
  const a = item.answer;
  const hits = a.kind === 'state' && Array.isArray(a.target.ids) ? (a.target.ids as string[]) : [];
  return { rule: String(item.params.rule), kind: String(item.params.kind ?? ''), cards, hits };
}

const picked = (r: ResponseValue): string[] | null => {
  if (r.kind !== 'state') return null;
  const ids = (r.value as { ids?: unknown }).ids;
  return Array.isArray(ids) ? ids.map(String) : null;
};

const placed = (r: ResponseValue): Record<string, string[]> | null => {
  if (r.kind !== 'state') return null;
  const bins = (r.value as { bins?: unknown }).bins;
  if (bins === null || typeof bins !== 'object') return null;
  return Object.fromEntries(
    Object.entries(bins as Record<string, unknown>).map(([k, v]) => [
      k,
      Array.isArray(v) ? v.map(String) : [],
    ]),
  );
};

/** The response picks exactly the hits other than `left` (a non-empty set of hits). */
function leavesOut(q: QuadItem, r: ResponseValue, left: (id: string) => boolean): boolean {
  const ids = picked(r);
  if (!ids) return false;
  const out = q.hits.filter(left);
  if (out.length === 0) return false;
  const want = q.hits.filter((id) => !left(id));
  return ids.length === want.length && want.every((id) => ids.includes(id));
}

/** A card of the item (by its form) sits in one of `bins`. */
function inBin(
  q: QuadItem,
  r: ResponseValue,
  bins: string[],
  is: (f: QuadForm, c: ShapeCard) => boolean,
): boolean {
  const p = placed(r);
  if (!p) return false;
  return q.cards.some((c) => is(c.form, c.card) && bins.some((b) => p[b]?.includes(c.id)));
}

const onCorner = (c: ShapeCard) => ((c.rotationDeg % 90) + 90) % 90 === 45;
/** A square of the item standing on a corner. */
const isDiamond = (q: QuadItem, id: string) => {
  const c = q.cards.find((x) => x.id === id);
  return !!c && isSquareForm(c.form) && onCorner(c.card);
};

function rule(
  id: string,
  applies: (q: QuadItem) => boolean,
  match: (q: QuadItem, r: ResponseValue) => boolean,
): MisconceptionRule {
  return {
    id,
    kind: 'answer',
    applies(item) {
      const q = quadItem(item);
      return q !== null && applies(q);
    },
    match(item, r) {
      const q = quadItem(item);
      return q !== null && applies(q) && match(q, r);
    },
  };
}

const formOf = (q: QuadItem, id: string) => q.cards.find((c) => c.id === id);
const hasSquare = (q: QuadItem) => q.cards.some((c) => isSquareForm(c.form));

function familyLeftOut(kind: 'rectangle' | 'rhombus', wrongBin: string) {
  return rule(
    kind === 'rectangle' ? 'squareNotRectangle' : 'squareNotRhombus',
    (q) => hasSquare(q) && ((q.rule === 'kind' && q.kind === kind) || q.rule === 'family'),
    (q, r) => {
      if (q.rule !== 'kind') return inBin(q, r, [wrongBin], (f) => isSquareForm(f));
      const square = (id: string) => isSquareForm(formOf(q, id)?.form ?? 'quad');
      // Only squares on their corners left out is MC.turned-square-diamond (one tag per answer,
      // 03 §7.1; PR #161 review R1).
      const out = q.hits.filter(square);
      if (out.length > 0 && out.every((id) => isDiamond(q, id))) return false;
      return leavesOut(q, r, square);
    },
  );
}

export const squareNotRectangle = familyLeftOut('rectangle', 'rhombus');
export const squareNotRhombus = familyLeftOut('rhombus', 'rect');

export const turnedSquareDiamond = rule(
  'turnedSquareDiamond',
  (q) =>
    q.cards.some((c) => isSquareForm(c.form) && onCorner(c.card)) &&
    (q.rule === 'kind' || q.rule === 'square-corners'),
  (q, r) => {
    const diamond = (id: string) => {
      const c = formOf(q, id);
      return !!c && isSquareForm(c.form) && onCorner(c.card);
    };
    // A find-all (by name or by square corners) has hits; a sort has bins.
    if (q.hits.length > 0) return leavesOut(q, r, diamond);
    return inBin(q, r, ['no'], (f, c) => isSquareForm(f) && onCorner(c));
  },
);

const looksOdd = (c: ShapeCard) => c.rotationDeg % 360 !== 0 || c.scale !== 1;

export const shapeByTurnOrSize = rule(
  'shapeByTurnOrSize',
  (q) =>
    q.rule === 'kind' &&
    q.hits.some((id) => {
      const c = formOf(q, id);
      return !!c && looksOdd(c.card);
    }) &&
    q.hits.some((id) => {
      const c = formOf(q, id);
      return !!c && !looksOdd(c.card);
    }),
  (q, r) => {
    // Every turned or resized hit left out (a square on its corner is the diamond rule's).
    const odd = (id: string) => {
      const c = formOf(q, id);
      return !!c && looksOdd(c.card) && !isDiamond(q, id);
    };
    // One tag per answer (PR #161 reviews R1, R2): when those hits are exactly the squares of a
    // rectangle or rhombus item, the same answer is the family rule's, which says more.
    const out = q.hits.filter(odd);
    const square = (id: string) => isSquareForm(formOf(q, id)?.form ?? 'quad');
    if (q.kind !== 'square' && out.length > 0 && out.every(square)) {
      const squares = q.hits.filter(square);
      if (squares.length === out.length) return false;
    }
    return leavesOut(q, r, odd);
  },
);

export const rectangleCalledRhombus = rule(
  'rectangleCalledRhombus',
  (q) => q.rule === 'family',
  (q, r) => inBin(q, r, ['rhombus', 'both'], (f) => isRectangle(f) && !isRhombus(f)),
);

export const rhombusCalledRectangle = rule(
  'rhombusCalledRectangle',
  (q) =>
    q.rule === 'family' ||
    (q.rule === 'kind' &&
      q.kind === 'rectangle' &&
      q.cards.some((c) => isRhombus(c.form) && !isRectangle(c.form))),
  (q, r) => {
    if (q.rule === 'family')
      return inBin(q, r, ['rect', 'both'], (f) => isRhombus(f) && !isRectangle(f));
    const ids = picked(r);
    return (
      !!ids &&
      ids.some((id) => {
        const c = formOf(q, id);
        return !!c && isRhombus(c.form) && !isRectangle(c.form);
      })
    );
  },
);
