// geo.identify `set: quads3` (GEO.13, GEO.14): every draw over many seeds. A card's props are its
// drawing's attributes; a square is a rectangle and a rhombus everywhere; every worked line is true
// of the card it is said about; the misconception rules never match a right answer.

import {
  type GeneratedItem,
  type ItemFormat,
  type ItemTemplate,
  type ParamValues,
  QUAD_FORMS,
  type QuadForm,
  quadAttributes,
  type ShapeCard,
  type Tier,
  widgetConfigSchema,
} from '@number-island/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { initContent, resetContent } from '../../content/binding';
import { checkResponse } from '../../items/check';
import { generateItemFromParams } from '../../items/generate';
import { itemExampleCorrect, itemSolution } from '../../items/solution';
import { misconceptionRule } from '../../misconceptions';
import {
  formIs,
  isRectangle,
  isRhombus,
  isSquareForm,
  QUAD_COLORS,
  QUAD_PICK_CARDS,
  QUAD_PICK_OPTIONS,
  QUAD_SCALES,
  QUAD_SORT_CARDS,
  QUAD_TURNS,
  quadSpeechKey,
} from './quads3';

let nextId = 0;
function tpl(format: ItemFormat): ItemTemplate {
  nextId += 1;
  return {
    id: `T.quads3.${nextId}`,
    skillId: 'GEO.14',
    format,
    tier: (format === 'shape-sort' ? 'concrete' : 'abstract') as Tier,
    generator: 'geo.identify',
    params: {},
    difficulty: { base: 0, features: {} },
    narration: { prompt: 'p.x', hints: ['h.one', 'h.two', 'h.three'] },
  };
}

beforeEach(() => {
  resetContent();
  initContent({ templates: [], narration: {}, misconceptions: [] });
});

const SEEDS = Array.from({ length: 150 }, (_, i) => i + 1);

function draw(format: ItemFormat, params: ParamValues, seed: number): GeneratedItem {
  const t = tpl(format);
  const item = generateItemFromParams(t, { set: 'quads3', ...params }, { seed });
  expect(widgetConfigSchema.safeParse(item.widget).success).toBe(true);
  expect(checkResponse(item, itemExampleCorrect(item, t)).correct).toBe(true);
  return item;
}

const cardsOf = (item: GeneratedItem): ShapeCard[] => {
  const w = item.widget;
  if (w.format === 'shape-sort') return w.cards.map((c) => c.card as ShapeCard);
  if (w.format === 'numeral-pick')
    return w.options.map((o) => (o.stimulus as { shapes: ShapeCard[] }).shapes[0] as ShapeCard);
  return [];
};

function cardIsDrawn(card: ShapeCard, sizes: boolean) {
  const form = card.form as QuadForm;
  expect(QUAD_FORMS).toContain(form);
  const a = quadAttributes(form);
  // What the card is said to have is what its drawing has (amendment 2).
  expect(card.shape).toBe(a.kind);
  expect(card.props.rightAngles).toBe(a.rightAngles);
  expect(card.props.equalSides).toBe(a.equalSides);
  expect([0, ...QUAD_TURNS]).toContain(card.rotationDeg);
  expect(sizes ? QUAD_SCALES : [1]).toContain(card.scale);
  expect(QUAD_COLORS).toContain(card.color as (typeof QUAD_COLORS)[number]);
}

const FIND = [
  { kind: 'square', withSquare: false },
  { kind: 'rectangle', withSquare: false },
  { kind: 'rhombus', withSquare: false },
  { kind: 'rectangle', withSquare: true },
  { kind: 'rhombus', withSquare: true },
] as const;

describe('quads3 find-all', () => {
  for (const f of FIND) {
    it(`${f.kind}${f.withSquare ? ' (a square among the hits)' : ''}: hits are exactly the ${f.kind}s`, () => {
      for (const seed of SEEDS) {
        const hits = 2 + (seed % 2);
        const sizes = f.withSquare && seed % 3 === 0;
        const item = draw(
          'shape-sort',
          {
            mode: 'find-all',
            rule: 'kind',
            kind: f.kind,
            withSquare: f.withSquare,
            hits,
            nonPrototypical: seed % 2 === 0,
            nearMiss: seed % 4 < 2,
            sizes,
          },
          seed,
        );
        const w = item.widget;
        if (w.format !== 'shape-sort' || item.answer.kind !== 'state') throw new Error('shape');
        expect(w.cards).toHaveLength(QUAD_PICK_CARDS);
        for (const c of cardsOf(item)) cardIsDrawn(c, sizes);
        const want = w.cards
          .filter((c) => formIs((c.card as ShapeCard).form as QuadForm, f.kind))
          .map((c) => c.id);
        expect(item.answer.target.ids).toEqual(want);
        expect(want).toHaveLength(hits);
        const forms = cardsOf(item).map((c) => c.form as QuadForm);
        if (f.withSquare) {
          // A square is always a hit, and never the only kind of hit.
          expect(forms.filter(isSquareForm).length).toBeGreaterThanOrEqual(1);
          expect(forms.some((x) => formIs(x, f.kind) && !isSquareForm(x))).toBe(true);
        } else if (f.kind !== 'square') {
          // GEO.13: no square, so the family question is never asked before GEO.14.
          expect(forms.some(isSquareForm)).toBe(false);
        }
        if (seed % 4 >= 2) expect(forms).not.toContain('rhombus-70');
        // Each worked line is true of its card.
        const steps = itemSolution(item, tpl('shape-sort')).slice(1);
        expect(steps).toHaveLength(hits);
        for (const s of steps) {
          const id = String(s.action?.args?.id);
          const shown = w.cards.find((c) => c.id === id)?.card as ShapeCard | undefined;
          const form = shown?.form as QuadForm;
          const key = isSquareForm(form) && f.kind !== 'square' ? `square-${f.kind}` : f.kind;
          expect(s.say).toBe(`gen.geo.quads.fits.${key}`);
        }
      }
    });
  }
});

describe('quads3 sorts', () => {
  for (const rule of ['square-corners', 'equal-sides', 'family'] as const) {
    it(`${rule}: every card fits exactly one bin, every bin gets a card`, () => {
      for (const seed of SEEDS) {
        const item = draw(
          'shape-sort',
          { mode: 'sort', rule, nonPrototypical: seed % 2 === 0, nearMiss: seed % 4 < 2 },
          seed,
        );
        const w = item.widget;
        if (w.format !== 'shape-sort' || !w.bins) throw new Error('sort');
        expect(w.cards).toHaveLength(QUAD_SORT_CARDS);
        for (const c of cardsOf(item)) cardIsDrawn(c, false);
        const binOf = (f: QuadForm) => {
          if (rule === 'square-corners') return isRectangle(f) ? 'yes' : 'no';
          if (rule === 'equal-sides') return isRhombus(f) ? 'yes' : 'no';
          if (isSquareForm(f)) return 'both';
          if (isRectangle(f)) return 'rect';
          if (isRhombus(f)) return 'rhombus';
          return null;
        };
        const placed = cardsOf(item).map((c) => binOf(c.form as QuadForm));
        expect(placed).not.toContain(null);
        for (const b of w.bins) expect(placed).toContain(b.id);
        // The example placement (each card in the bin its own attributes give) is the only one.
        const right = {
          kind: 'state' as const,
          value: {
            bins: Object.fromEntries(
              w.bins.map((b) => [
                b.id,
                w.cards.filter((_, i) => placed[i] === b.id).map((c) => c.id),
              ]),
            ),
          },
        };
        expect(checkResponse(item, right).correct).toBe(true);
        if (rule === 'family') {
          // A square in a one-family bin is wrong, and the line that teaches it applies.
          const sq = w.cards.find((c) => isSquareForm((c.card as ShapeCard).form as QuadForm));
          if (sq) {
            const moved = structuredClone(right);
            moved.value.bins.both = (moved.value.bins.both ?? []).filter((id) => id !== sq.id);
            moved.value.bins.rect = [...(moved.value.bins.rect ?? []), sq.id];
            expect(checkResponse(item, moved).correct).toBe(false);
            expect(misconceptionRule('squareNotRhombus')?.match(item, moved)).toBe(true);
          }
        }
      }
    });
  }
});

describe('quads3 numeral-pick (GEO.14.t4)', () => {
  for (const kind of ['rectangle', 'rhombus'] as const) {
    it(`which shape is a ${kind}: the only one is a square`, () => {
      for (const seed of SEEDS) {
        const item = draw(
          'numeral-pick',
          { rule: 'kind', kind, withSquare: true, nonPrototypical: seed % 2 === 0, nearMiss: true },
          seed,
        );
        const w = item.widget;
        if (w.format !== 'numeral-pick' || item.answer.kind !== 'choice') throw new Error('pick');
        expect(w.options).toHaveLength(QUAD_PICK_OPTIONS);
        const cards = cardsOf(item);
        for (const c of cards) cardIsDrawn(c, false);
        const yes = w.options.filter((_, i) => formIs(cards[i]?.form as QuadForm, kind));
        expect(yes.map((o) => o.id)).toEqual([item.answer.id]);
        expect(isSquareForm(cards[w.options.indexOf(yes[0] as never)]?.form as QuadForm)).toBe(
          true,
        );
        // Options speak attributes, never a name.
        w.options.forEach((o, i) => {
          expect(o.speak).toBe(quadSpeechKey(cards[i]?.form as QuadForm));
          expect(o.label).toBeUndefined();
        });
      }
    });
  }
});

describe('quads3 misconception rules never match a right answer', () => {
  const RULES = [
    'squareNotRectangle',
    'squareNotRhombus',
    'turnedSquareDiamond',
    'shapeByTurnOrSize',
    'rectangleCalledRhombus',
    'rhombusCalledRectangle',
  ];
  it('over find-all, sorts and picks', () => {
    const items: GeneratedItem[] = [];
    for (const seed of SEEDS.slice(0, 60)) {
      for (const f of FIND)
        items.push(
          draw(
            'shape-sort',
            {
              mode: 'find-all',
              rule: 'kind',
              ...f,
              hits: 3,
              nonPrototypical: true,
              sizes: f.withSquare,
            },
            seed,
          ),
        );
      for (const rule of ['square-corners', 'equal-sides', 'family'])
        items.push(
          draw('shape-sort', { mode: 'sort', rule, nonPrototypical: true, nearMiss: true }, seed),
        );
    }
    for (const item of items) {
      const right = itemExampleCorrect(item, tpl(item.widget.format));
      for (const r of RULES) expect(misconceptionRule(r)?.match(item, right), r).toBe(false);
    }
  });

  it('a turned square left out is the diamond rule; a square left out is the family rule', () => {
    let diamonds = 0;
    for (const seed of SEEDS) {
      const item = draw(
        'shape-sort',
        {
          mode: 'find-all',
          rule: 'kind',
          kind: 'rectangle',
          withSquare: true,
          hits: 2,
          nonPrototypical: true,
        },
        seed,
      );
      const w = item.widget;
      if (w.format !== 'shape-sort' || item.answer.kind !== 'state') continue;
      const ids = item.answer.target.ids as string[];
      const squares = w.cards.filter((c) => isSquareForm((c.card as ShapeCard).form as QuadForm));
      const left = {
        kind: 'state' as const,
        value: { ids: ids.filter((id) => !squares.some((s) => s.id === id)) },
      };
      const onCorner = squares.every((s) => (s.card as ShapeCard).rotationDeg % 90 === 45);
      // One tag per answer (PR #161 review R1): the diamond rule, or the family rule, never both.
      expect(misconceptionRule('squareNotRectangle')?.match(item, left)).toBe(!onCorner);
      expect(misconceptionRule('turnedSquareDiamond')?.match(item, left)).toBe(onCorner);
      if (onCorner) diamonds += 1;
    }
    expect(diamonds).toBeGreaterThan(5);
  });
});

describe('PR #161 review R1', () => {
  const RULES = [
    'squareNotRectangle',
    'squareNotRhombus',
    'turnedSquareDiamond',
    'shapeByTurnOrSize',
    'rectangleCalledRhombus',
    'rhombusCalledRectangle',
  ];
  it('a find-all with some hits left out (everything else right) gets at most one tag', () => {
    let tagged = 0;
    for (const seed of SEEDS) {
      for (const f of FIND) {
        const item = draw(
          'shape-sort',
          {
            mode: 'find-all',
            rule: 'kind',
            ...f,
            hits: 3,
            nonPrototypical: true,
            sizes: f.withSquare,
          },
          seed,
        );
        if (item.answer.kind !== 'state') continue;
        const hits = item.answer.target.ids as string[];
        // Every non-empty set of hits left out.
        for (let mask = 1; mask < 1 << hits.length; mask += 1) {
          const ids = hits.filter((_, i) => !(mask & (1 << i)));
          const response = { kind: 'state' as const, value: { ids } };
          const matched = RULES.filter((x) => misconceptionRule(x)?.match(item, response));
          expect(matched.length, `${seed} ${f.kind} ${ids} ${matched}`).toBeLessThanOrEqual(1);
          tagged += matched.length;
        }
      }
    }
    expect(tagged).toBeGreaterThan(100);
  });

  it('a wrong drawing on the dot grid gets a dot-grid line, not "turn a piece"', () => {
    const t: ItemTemplate = {
      ...tpl('shape-compose'),
      generator: 'geo.draw',
      skillId: 'GEO.13',
      tier: 'pictorial',
    };
    for (const kind of ['rectangle', 'square', 'rhombus']) {
      const item = generateItemFromParams(t, {
        kind,
        sides: 4,
        tool: 'dots',
        cols: 6,
        rows: 3,
      });
      const triangle = {
        kind: 'state' as const,
        value: {
          points: [
            [0, 0],
            [2, 0],
            [0, 2],
          ],
        },
      };
      const res = checkResponse(item, triangle);
      expect(res.correct).toBe(false);
      expect(res.feedback).toBe('fb.shape-compose.retry-draw');
    }
  });
});

describe('GEO.13.t1: find-all by one attribute (PR #161 evidence review)', () => {
  for (const rule of ['square-corners', 'equal-sides'] as const) {
    it(`${rule}: hits are exactly the cards with it, and its near miss is always shown`, () => {
      const has = rule === 'square-corners' ? isRectangle : isRhombus;
      const near = rule === 'square-corners' ? 'rhombus-70' : 'rect-3-2';
      for (const seed of SEEDS) {
        const hits = 2 + (seed % 2);
        const item = draw(
          'shape-sort',
          { mode: 'find-all', rule, hits, nonPrototypical: seed % 2 === 0 },
          seed,
        );
        const w = item.widget;
        if (w.format !== 'shape-sort' || item.answer.kind !== 'state') throw new Error('find');
        expect(w.cards).toHaveLength(QUAD_PICK_CARDS);
        expect(w.bigCards).toBeUndefined();
        for (const c of cardsOf(item)) cardIsDrawn(c, false);
        const forms = cardsOf(item).map((c) => c.form as QuadForm);
        expect(forms.filter((f) => f === near)).toHaveLength(1);
        const want = w.cards
          .filter((c) => has((c.card as ShapeCard).form as QuadForm))
          .map((c) => c.id);
        expect(item.answer.target.ids).toEqual(want);
        expect(want).toHaveLength(hits);
        expect(item.params.rule).toBe(rule);
      }
    });
  }

  it('the family sort draws 4 big cards: squares, 3:2 rectangles and rhombuses only', () => {
    for (const seed of SEEDS) {
      const item = draw('shape-sort', { mode: 'sort', rule: 'family', nearMiss: true }, seed);
      const w = item.widget;
      if (w.format !== 'shape-sort') throw new Error('sort');
      expect(w.bigCards).toBe(true);
      expect(w.cards).toHaveLength(4);
      for (const c of cardsOf(item))
        expect(['square', 'rect-3-2', 'rhombus-60', 'rhombus-70']).toContain(c.form);
    }
  });
});

describe('PR #161 review R2', () => {
  it('both resized hits left out (a square and a rectangle) is the turn-or-size rule alone', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const item = draw(
        'shape-sort',
        {
          mode: 'find-all',
          rule: 'kind',
          kind: 'rectangle',
          withSquare: true,
          hits: 3,
          nonPrototypical: false,
          sizes: true,
        },
        seed,
      );
      const w = item.widget;
      if (w.format !== 'shape-sort' || item.answer.kind !== 'state') continue;
      const hits = item.answer.target.ids as string[];
      const card = (id: string) => w.cards.find((c) => c.id === id)?.card as ShapeCard;
      const resized = hits.filter((id) => card(id).scale !== 1);
      const kept = hits.filter((id) => card(id).scale === 1);
      if (kept.length === 0) continue;
      if (!resized.some((id) => card(id).form === 'square')) continue;
      if (!resized.some((id) => card(id).form !== 'square')) continue;
      seen += 1;
      const r = { kind: 'state' as const, value: { ids: kept } };
      expect(misconceptionRule('shapeByTurnOrSize')?.match(item, r)).toBe(true);
      expect(misconceptionRule('squareNotRectangle')?.match(item, r)).toBe(false);
    }
    expect(seen).toBeGreaterThan(3);
  });
});
