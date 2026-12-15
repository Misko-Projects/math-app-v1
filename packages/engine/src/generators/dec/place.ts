// dec.place (03 §5.6; #17 slice 7c: DEC.01–DEC.03): tenths and hundredths, read as the fractions
// they are. Every value is in hundredths (03 §2.3: params are integers), under one whole: 30 is
// 0.3, 47 is 0.47, 5 is 0.05. `places` is how the number is written: 1 (tenths, a multiple of
// ten) or 2 (hundredths).
// Modes, by format:
// - read  fraction-line: a 0–1 line in tenths, only 0 and 1 labelled (decimalLabels), the flag
//         on an inside tick; the child types the decimal with the point key (DEC.01).
//         area-tiles: a 10 × 10 grid that is one whole, the first `hundredths` squares shaded
//         row by row; the child types how many hundredths (DEC.02). The grid is shown, not
//         shaded by the child: at 960 × 600 its squares are 31 px, under the 64 px target.
//         number-line-place: a line from one tenth to the next in hundredths (valueScale 100),
//         labelled at both ends and halfway; the flag on an unlabelled tick, the decimal typed
//         (DEC.03).
// - build base-ten-build, the flat as one whole (wholeIs flat): make the number with flats, rods
//         (tenths) and, for hundredths, units (DEC.01, DEC.02).
// - shaded number-pad, fraction-strip: a bar in tenths with some shaded, typed as a decimal
//         (DEC.01).
// - write number-pad: a/10 or a/100 = ?, typed as a decimal (DEC.01, DEC.02).
// - parts number-pad: "4 tenths and 7 hundredths" said, the decimal typed (DEC.02). The picture
//   (#239): the rods and small cubes said, beside the flat that is one whole (`base-ten` with
//   `wholeIs: 'flat'`), never their digits.
// - compare  compare `symbol`: two decimals, < > or = (DEC.03).
// - greater  number-pad: type the greater of two decimals (DEC.03); the two are written side by
//   side as the prompt says them (#239).
// The two numbers of a comparison come from a pair class (`pair`), so neither the length of a
// numeral nor its digits read as a whole number decide it every time:
//   longer-smaller    a tenth against a longer number with a smaller tenths digit (0.5 / 0.25,
//                     0.2 / 0.19, 0.4 / 0.05): reading the digits as whole numbers gets it wrong;
//   longer-larger     a tenth against a longer number with the same tenths digit (0.7 / 0.72);
//   longer-up         a tenth against a longer number with a larger tenths digit (0.3 / 0.45);
//   same-length       two different hundredths (0.47 / 0.52);
//   equal             a tenth against the same number written in hundredths (0.5 / 0.50).
// The sides are swapped on a coin (`swap`).

import type {
  ExpressionToken,
  ItemFormat,
  LessonStep,
  ResponseValue,
  StimulusSpec,
} from '@number-island/shared';
import { hasBoundNarration } from '../../content/binding';
import {
  asNum,
  asStr,
  correctFromAnswer,
  finish,
  pickVars,
  promptSays,
  sampleAll,
} from '../common';
import { relation } from '../compare/shared';
import type { BuildContext, GeneratorDef, GeneratorOutput } from '../types';

export const DEC_MODES = [
  'read',
  'build',
  'shaded',
  'write',
  'parts',
  'compare',
  'greater',
] as const;
export type DecMode = (typeof DEC_MODES)[number];
export const DEC_PAIRS = [
  'longer-smaller',
  'longer-larger',
  'longer-up',
  'same-length',
  'equal',
] as const;
export type DecPair = (typeof DEC_PAIRS)[number];

/** The places a value is written with on its own: tenths when it is a whole number of tenths. */
export const placesOf = (h: number): 1 | 2 => (h % 10 === 0 ? 1 : 2);
/** A value in hundredths as a number (0.47), exact to two places. */
export const decValue = (h: number): number => Number((h / 100).toFixed(2));

/** A format's own mode, for a template that names none (`mode: auto`). */
const FORMAT_MODE: Partial<Record<ItemFormat, DecMode>> = {
  'base-ten-build': 'build',
  'number-pad': 'write',
  compare: 'compare',
};

const modeOf = (p: Record<string, unknown>, format?: ItemFormat): DecMode => {
  const m = asStr(p.mode as never);
  if ((DEC_MODES as readonly string[]).includes(m)) return m as DecMode;
  return (format && FORMAT_MODE[format]) ?? 'read';
};

/** How the number is written: the template's `places`, or as it is (`0`: tenths when it can). */
const placesParam = (p: Record<string, unknown>, h: number): 1 | 2 => {
  const places = asNum(p.places as never, 0);
  return places === 1 || places === 2 ? places : placesOf(h);
};

/** The two numbers of a comparison (left, right) in hundredths, and how the right is written. */
export function pairOf(p: Record<string, unknown>): {
  left: number;
  right: number;
  leftPlaces: 1 | 2;
  rightPlaces: 1 | 2;
} {
  const a = asNum(p.hundredths as never);
  const b = asNum(p.other as never);
  const equal = asStr(p.pair as never) === 'equal';
  const swap = p.swap === true;
  // The tenth is `hundredths`; the other number `other` (in `equal`, the same value in hundredths).
  const first = { v: a, places: placesOf(a) };
  const second = { v: b, places: equal ? (2 as const) : placesOf(b) };
  const [l, r] = swap ? [second, first] : [first, second];
  return { left: l.v, right: r.v, leftPlaces: l.places, rightPlaces: r.places };
}

/** Draws a pair of the class: a tenth (`hundredths`) and the other number (`other`). */
function drawPair(pair: DecPair, rng: import('../../rng').Rng): { a: number; b: number } {
  switch (pair) {
    case 'longer-smaller': {
      // 0.5 / 0.25: the other has a smaller tenths digit (possibly 0: 0.07 against 0.4) and a
      // hundredths digit, and its digits read as a whole number are more than the tenth's (25 > 5,
      // 7 > 4), so reading them as whole numbers always gets it wrong.
      for (let i = 0; i < 32; i++) {
        const t = rng.int(1, 9);
        const b = 10 * rng.int(0, t - 1) + rng.int(1, 9);
        if (b > t) return { a: 10 * t, b };
      }
      return { a: 50, b: 25 };
    }
    case 'longer-larger': {
      const t = rng.int(1, 9);
      return { a: 10 * t, b: 10 * t + rng.int(1, 9) };
    }
    case 'longer-up': {
      const t = rng.int(1, 8);
      return { a: 10 * t, b: 10 * rng.int(t + 1, 9) + rng.int(1, 9) };
    }
    case 'same-length': {
      const a = 10 * rng.int(0, 9) + rng.int(1, 9);
      let b = 10 * rng.int(0, 9) + rng.int(1, 9);
      if (b === a) b = a === 99 ? 98 : a + 1 === 100 ? a - 1 : a % 10 === 9 ? a - 1 : a + 1;
      return { a, b };
    }
    case 'equal': {
      const t = rng.int(1, 9);
      return { a: 10 * t, b: 10 * t };
    }
  }
}

const num = (v: number, places?: 1 | 2): ExpressionToken =>
  places ? { t: 'num', v: decValue(v), places } : { t: 'num', v };
const numeral = (h: number, places: 1 | 2): StimulusSpec => ({
  kind: 'expression',
  expr: { tokens: [num(h, places)] },
});
/**
 * "Put in 3 rods, one for each tenth.": the count and its piece one clip, number first
 * (`word.rods-3`, Refs #36). With no narration bound (a bare generator test) the count stays a
 * number, so the item and its solution are exactly what they were.
 */
const piecesWord = (piece: 'rods' | 'small-cubes', count: number): string | number =>
  hasBoundNarration() ? `${piece}-${count}` : count;
const say = (key: string, vars: Record<string, string | number>, action?: LessonStep['action']) =>
  action
    ? { actor: 'demo' as const, say: key, vars, action }
    : { actor: 'demo' as const, say: key, vars };

/** Tolerance for a typed decimal: exact to the hundredth, without float noise (03 §5.5). */
const DEC_TOLERANCE = 0.001;

export const decPlace: GeneratorDef = {
  id: 'dec.place',
  formats: [
    'fraction-line',
    'base-ten-build',
    'area-tiles',
    'number-pad',
    'compare',
    'number-line-place',
  ],
  params: {
    hundredths: {
      type: 'int',
      default: { kind: 'int', min: 1, max: 99 },
      doc: 'the number in hundredths, 1–99 (a multiple of ten with places 1); in a comparison, the tenth of the pair',
    },
    places: {
      type: 'int',
      default: { kind: 'const', value: 0 },
      doc: '1: tenths (hundredths a multiple of ten); 2: hundredths; 0: as the number is written',
    },
    mode: {
      type: 'string',
      values: ['auto', ...DEC_MODES],
      default: { kind: 'const', value: 'auto' },
      doc: "auto (the format's own: read, build, write or compare), read, build, shaded (a bar in tenths), write (fraction to decimal), parts (tenths and hundredths said), compare (symbol), greater (type the greater)",
    },
    other: {
      type: 'int',
      default: { kind: 'int', min: 1, max: 99 },
      doc: 'compare, greater: the other number in hundredths (drawn from the pair class)',
    },
    pair: {
      type: 'string',
      values: [...DEC_PAIRS],
      default: { kind: 'const', value: 'longer-smaller' },
      doc: 'compare, greater: the pair class (longer-smaller, longer-larger, longer-up, same-length, equal)',
    },
    swap: {
      type: 'bool',
      default: { kind: 'const', value: false },
      doc: 'compare, greater: the tenth on the right',
    },
  },
  derived: ['result'],
  features: {
    hundredths: { weight: 0.5, doc: 'the number (or one of the pair) has hundredths' },
    zeroTenths: { weight: 0.6, doc: 'a number under one tenth (0.05)' },
    longerSmaller: { weight: 0.7, doc: 'a comparison where the longer numeral is the smaller' },
  },
  narration: [
    'gen.dec.place.count-line',
    'gen.dec.place.count-grid',
    'gen.dec.place.count-hundredths',
    'gen.dec.place.is1',
    'gen.dec.place.is2',
    'gen.dec.place.is-count',
    'gen.dec.place.build1',
    'gen.dec.place.build2',
    'gen.dec.place.rods',
    'gen.dec.place.cubes',
    'gen.dec.place.write1',
    'gen.dec.place.write2',
    'gen.dec.place.parts',
    'gen.dec.place.same-unit',
    'gen.dec.place.greater',
    'gen.dec.place.equal',
  ],
  sample(spec, rng) {
    const p = sampleAll(spec, rng);
    const mode = modeOf(p);
    // A template that names a one-number mode does not show `other`, so it mirrors `hundredths`
    // and two items that look the same share their identity (`itemKey`). The draw itself is kept,
    // so the rng stream and every other param are as before (review R2). `auto` is left as drawn:
    // without the format, sample cannot tell whether it compares.
    if (mode !== 'compare' && mode !== 'greater') {
      const named = (DEC_MODES as readonly string[]).includes(asStr(p.mode as never));
      return named ? { ...p, other: p.hundredths as number } : p;
    }
    // A stored attempt replays from its params: fixed numbers are kept as they were drawn.
    if (spec.hundredths?.kind === 'const' && spec.other?.kind === 'const') return p;
    const pair = asStr(p.pair) as DecPair;
    const { a, b } = drawPair(
      (DEC_PAIRS as readonly string[]).includes(pair) ? pair : 'longer-smaller',
      rng.fork('pair'),
    );
    return { ...p, hundredths: a, other: b };
  },
  derive(p) {
    const mode = modeOf(p);
    if (mode === 'compare' || mode === 'greater') {
      return { result: Math.max(asNum(p.hundredths), asNum(p.other)) };
    }
    return { result: asNum(p.hundredths) };
  },
  accepts(p, t) {
    const h = asNum(p.hundredths);
    const places = placesParam(p, h);
    const mode = modeOf(p, t.format);
    if (!Number.isInteger(h) || h < 1 || h > 99) return false;
    if (places !== 1 && places !== 2) return false;
    if (mode === 'compare' || mode === 'greater') {
      const o = asNum(p.other);
      if (!Number.isInteger(o) || o < 1 || o > 99) return false;
      const equal = asStr(p.pair) === 'equal';
      if (equal !== (o === h)) return false;
      // "Which is greater, 0.5 or 0.25?" names the tenth first and the hundredths number second.
      if (mode === 'greater' && (equal || h % 10 !== 0 || o % 10 === 0)) return false;
      return mode === 'compare' ? t.format === 'compare' : t.format === 'number-pad';
    }
    if (places === 1 && h % 10 !== 0) return false;
    if (places === 2 && h % 10 === 0) return false;
    switch (mode) {
      case 'read':
        if (t.format === 'fraction-line') return places === 1;
        if (t.format === 'area-tiles') return true;
        // The flag never on a labelled tick: the ends and the halfway tick are labelled.
        if (t.format === 'number-line-place') return places === 2 && h % 5 !== 0;
        return false;
      case 'build':
        return t.format === 'base-ten-build';
      case 'shaded':
        return t.format === 'number-pad' && t.representation === 'fraction-strip' && places === 1;
      case 'write':
        return t.format === 'number-pad' && t.representation !== 'fraction-strip';
      case 'parts':
        // Both parts said: a tenths digit and a hundredths digit, neither zero.
        return t.format === 'number-pad' && places === 2 && h >= 10;
      default:
        return false;
    }
  },
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template: t } = ctx;
    const mode = modeOf(params, t.format);
    const h = asNum(params.hundredths);
    const places = placesParam(params, h);
    if (mode === 'compare' || mode === 'greater') {
      const { left, right, leftPlaces, rightPlaces } = pairOf(params);
      const pair = asStr(params.pair) as DecPair;
      const vars = pickVars(t, {
        x: left,
        y: right,
        xh: left,
        yh: right,
        a: h,
        b: asNum(params.other),
      });
      const math = {
        hundredths: 1,
        zeroTenths: Math.min(left, right) < 10 ? 1 : 0,
        longerSmaller: pair === 'longer-smaller' ? 1 : 0,
      };
      if (mode === 'compare') {
        return finish(decPlace, ctx, {
          params,
          vars,
          math,
          widget: {
            format: 'compare',
            left: numeral(left, leftPlaces),
            right: numeral(right, rightPlaces),
            ask: 'symbol',
            allowMatchLines: false,
          },
          answer: { kind: 'choice', id: relation(left, right) },
        });
      }
      return finish(decPlace, ctx, {
        params,
        vars,
        math,
        widget: {
          format: 'number-pad',
          // The two numbers as the bound prompt writes them (#239, "{a|dec:1} or {b|dec:2}"),
          // side by side: which is greater is the child's.
          stimulus:
            promptSays(t, 'a') && promptSays(t, 'b')
              ? {
                  kind: 'expression',
                  expr: {
                    tokens: [
                      { t: 'num', v: decValue(h), places: 1 },
                      { t: 'num', v: decValue(asNum(params.other)), places: 2 },
                    ],
                  },
                }
              : { kind: 'none' },
          blanks: [{ id: 'x', maxDigits: 3, allowDecimal: true }],
          unit: null,
        },
        answer: {
          kind: 'number',
          value: decValue(Math.max(left, right)),
          tolerance: DEC_TOLERANCE,
        },
      });
    }
    const tenths = Math.floor(h / 10);
    const ones = h % 10;
    const vars = pickVars(t, { v: h, t: tenths, o: ones, n: places === 1 ? tenths : h });
    const math = {
      hundredths: places === 2 ? 1 : 0,
      zeroTenths: h < 10 ? 1 : 0,
      longerSmaller: 0,
    };
    const typed = { kind: 'number' as const, value: decValue(h), tolerance: DEC_TOLERANCE };
    // A hint picture for tenths: the bar in tenths with the number shaded (never for an item
    // whose own picture is that bar).
    const bar: StimulusSpec = {
      kind: 'fraction',
      shape: 'bar',
      parts: 10,
      shaded: tenths,
      equalParts: true,
    };
    const tenthsOverlay =
      places === 1 && t.representation !== 'fraction-strip' ? { overlay: bar } : {};
    switch (t.format) {
      case 'fraction-line':
        return finish(decPlace, ctx, {
          params,
          vars,
          math,
          widget: {
            format: 'fraction-line',
            max: 1,
            denominator: 10,
            ticksShown: true,
            labels: 'wholes',
            mode: 'read',
            target: { a: tenths, b: 10 },
            skin: 'line',
            decimalLabels: true,
          },
          answer: typed,
          ...tenthsOverlay,
        });
      case 'area-tiles':
        return finish(decPlace, ctx, {
          params,
          vars,
          math,
          widget: {
            format: 'area-tiles',
            region: { w: 10, h: 10, mask: '1'.repeat(h) + '0'.repeat(100 - h) },
            mode: 'count',
            gridShown: true,
            sideLabels: false,
            unit: 'sq-units',
            decimalGrid: true,
          },
          answer: { kind: 'number', value: h },
        });
      case 'number-line-place': {
        const lo = 10 * tenths;
        const widget = {
          format: 'number-line-place' as const,
          min: lo,
          max: lo + 10,
          ticksEvery: 1,
          labelsEvery: 5,
          target: h,
          mode: 'read' as const,
          snap: 'tick' as const,
          vertical: false,
          valueScale: 100 as const,
        };
        return finish(decPlace, ctx, {
          params,
          vars,
          math,
          widget,
          answer: { kind: 'number', value: h },
        });
      }
      case 'base-ten-build':
        return finish(decPlace, ctx, {
          params,
          vars,
          math,
          widget: {
            format: 'base-ten-build',
            target: h,
            mode: 'build',
            // Tenths: the flat stands by as the one whole the rods make. Hundredths: rods and
            // cubes only (no value reaches a whole), so the mat keeps its 18 px pieces at 960 × 600.
            pieces: { thousands: false, hundreds: places === 1, tens: true, ones: places === 2 },
            wholeIs: 'flat',
          },
          answer: { kind: 'state', checker: 'baseten.value', target: { value: h } },
          ...tenthsOverlay,
        });
      default: {
        // number-pad: write (a fraction, or a bar in tenths) or parts (said).
        const den = places === 1 ? 10 : 100;
        const top = places === 1 ? tenths : h;
        const strip = mode === 'shaded';
        const tokens: ExpressionToken[] =
          mode === 'write' && !strip
            ? [
                { t: 'frac', a: top, b: den },
                { t: 'rel', v: '=' },
                { t: 'blank', id: 'x' },
              ]
            : [{ t: 'blank', id: 'x' }];
        return finish(decPlace, ctx, {
          params,
          vars,
          math,
          widget: {
            format: 'number-pad',
            stimulus: strip
              ? bar
              : mode === 'parts' && promptSays(t, 't') && promptSays(t, 'o')
                ? // The tenths and hundredths said, as rods and small cubes beside the flat
                  // that is one whole (#239), never their digits side by side.
                  { kind: 'base-ten', hundreds: 0, tens: tenths, ones, wholeIs: 'flat' }
                : { kind: 'none' },
            expression: { tokens },
            blanks: [{ id: 'x', maxDigits: 3, allowDecimal: true }],
            unit: null,
          },
          answer: typed,
          ...tenthsOverlay,
        });
      }
    }
  },
  exampleCorrect(out): ResponseValue {
    if (out.answer.kind === 'state') return { kind: 'state', value: canonicalMat(out) };
    return correctFromAnswer(out.answer);
  },
  solution(out): LessonStep[] {
    const p = out.params;
    const w = out.widget;
    const mode = modeOf(p, w.format);
    if (mode === 'compare' || mode === 'greater') {
      const { left, right } = pairOf(p);
      // Both numbers in the same unit first (hundredths), then compared (DEC.03 carries no grid).
      const same = say('gen.dec.place.same-unit', { x: left, y: right, xh: left, yh: right });
      if (w.format === 'compare') {
        const id = out.answer.kind === 'choice' ? out.answer.id : '=';
        const line =
          left === right
            ? say('gen.dec.place.equal', { xh: left })
            : say('gen.dec.place.greater', {
                big: Math.max(left, right),
                small: Math.min(left, right),
              });
        return [same, { ...line, action: { op: 'place-symbol', args: { symbol: id } } }];
      }
      const big = Math.max(left, right);
      return [
        same,
        say(
          'gen.dec.place.greater',
          { big, small: Math.min(left, right) },
          { op: 'type', args: { blank: 'x', value: decValue(big) } },
        ),
      ];
    }
    const h = asNum(p.hundredths);
    const places = placesParam(p, h);
    const tenths = Math.floor(h / 10);
    const ones = h % 10;
    // The first line is the method (the worked-step hint speaks it), never the number asked; the
    // last line says the number and gives it.
    const is = (action: LessonStep['action']) => say(`gen.dec.place.is${places}`, { v: h }, action);
    switch (w.format) {
      case 'fraction-line':
        return [
          say('gen.dec.place.count-line', {}),
          is({ op: 'answer', args: { value: decValue(h) } }),
        ];
      case 'area-tiles':
        return [
          say('gen.dec.place.count-grid', {}),
          say('gen.dec.place.is-count', { n: h }, { op: 'answer', args: { value: h } }),
        ];
      case 'number-line-place':
        return [
          say('gen.dec.place.count-hundredths', {}),
          is({ op: 'answer', args: { value: h } }),
        ];
      case 'base-ten-build': {
        const steps: LessonStep[] = [say(`gen.dec.place.build${places}`, {})];
        if (tenths > 0)
          steps.push(
            say(
              'gen.dec.place.rods',
              { t: piecesWord('rods', tenths) },
              {
                op: 'add-piece',
                args: { kind: 'tens', count: tenths },
              },
            ),
          );
        if (ones > 0)
          steps.push(
            say(
              'gen.dec.place.cubes',
              { o: piecesWord('small-cubes', ones) },
              {
                op: 'add-piece',
                args: { kind: 'ones', count: ones },
              },
            ),
          );
        return steps;
      }
      default:
        return [
          say(mode === 'parts' ? 'gen.dec.place.parts' : `gen.dec.place.write${places}`, {}),
          is({ op: 'type', args: { blank: 'x', value: decValue(h) } }),
        ];
    }
  },
};

/** The fewest pieces of a build's value: rods (tenths) and units (hundredths). */
function canonicalMat(out: GeneratorOutput): Record<string, number> {
  const h = out.answer.kind === 'state' ? Number(out.answer.target.value) : 0;
  return { thousands: 0, hundreds: 0, tens: Math.floor(h / 10), ones: h % 10 };
}
