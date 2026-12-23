import { describe, expect, it } from 'vitest';
import { MIN_TARGET_PX, TARGET_GAP_PX, TARGET_PX } from '../../tokens/tokens';
import { type AreaModelSpec, splitNumeralPx } from '../kit/areaModel';
import { fitLabelledLine } from '../kit/labelledLine';
import { PAD_KEYS_CHOICES, padKeysSize } from '../kit/padKeys';
import type { ConfigFor } from '../types';
import {
  ASK_GAP,
  askModes,
  besidePictureW,
  MIN_ASK,
  PAD_CONTROLS,
  padControlsSize,
  padRowSize,
  pictureTooSmallIn,
  planBreak,
  planPad,
  planPadRow,
  SNUG_CARD,
  STACK_BELOW_W,
} from './layout';

type Stimulus = ConfigFor<'number-pad'>['stimulus'];
type LineSpec = Extract<Stimulus, { kind: 'number-line' }>;

/** The smallest widget area (906 × 373) inside its card, and the pier's own areas (#12). */
const ROOMS = {
  minInner: { w: 852, h: 319 },
  pierK960: { w: 858, h: 366 },
  pierG1960: { w: 858, h: 358 },
  tablet: { w: 1178, h: 566 },
  portrait: { w: 692, h: 758 },
};
/** Check as measured (kit `useActionSize`): icon-only in K, with its word from Grade 1. */
const BUTTON = { k: { w: 114, h: 102 }, 'g1-up': { w: 186, h: 82 } } as const;
const AGES = ['k', 'g1-up'] as const;

describe('the number pad keys (kit padKeys)', () => {
  it('every choice keeps the minimum target and the 12 px gap', () => {
    for (const age of AGES) {
      for (const c of PAD_KEYS_CHOICES) {
        const size = padKeysSize(c, age);
        const cols = c.shape === '4x3' ? 4 : 3;
        const rows = 12 / cols;
        const key = c.compact ? MIN_TARGET_PX[age] : TARGET_PX[age].big;
        expect(key).toBeGreaterThanOrEqual(MIN_TARGET_PX[age]);
        expect(size.w).toBe(cols * key + (cols - 1) * TARGET_GAP_PX);
        // A compact key's row holds its 4 px ledge, so the key itself is the full target.
        expect(size.h).toBeGreaterThanOrEqual(
          rows * MIN_TARGET_PX[age] + (rows - 1) * TARGET_GAP_PX,
        );
      }
    }
  });

  it('a K pad of 80 px keys is taller than the smallest area unless it turns 4 × 3', () => {
    expect(padKeysSize({ shape: '3x4', compact: true }, 'k').h).toBeGreaterThan(ROOMS.minInner.h);
    expect(padKeysSize({ shape: '4x3', compact: true }, 'k').h).toBeLessThanOrEqual(
      ROOMS.minInner.h,
    );
  });
});

describe('planPad', () => {
  it('fits every supported area in both age modes, the question at least its minimum', () => {
    for (const [name, room] of Object.entries(ROOMS)) {
      for (const age of AGES) {
        const plan = planPad(room, BUTTON[age], age);
        const what = `${name} ${age}`;
        expect(plan.fits, what).toBe(true);
        expect(plan.controls.h, what).toBeLessThanOrEqual(room.h);
        expect(plan.controls.w, what).toBeLessThanOrEqual(room.w);
        expect(plan.ask.w, what).toBeGreaterThanOrEqual(MIN_ASK.w);
        expect(plan.ask.h, what).toBeGreaterThanOrEqual(MIN_ASK.h);
        if (plan.stacked) {
          expect(plan.ask.h + ASK_GAP + plan.controls.h, what).toBeLessThanOrEqual(room.h);
        } else {
          expect(plan.ask.w + ASK_GAP + plan.controls.w, what).toBeLessThanOrEqual(room.w);
        }
      }
    }
  });

  it('keeps the designed pad where the room allows and gives way in order', () => {
    // Tablet: big keys, Check under them.
    expect(planPad(ROOMS.tablet, BUTTON.k, 'k')).toMatchObject({
      shape: '3x4',
      compact: false,
      check: 'under',
      stacked: false,
    });
    // The pier at 960 × 600, Grade 1: big keys with Check beside them.
    expect(planPad(ROOMS.pierG1960, BUTTON['g1-up'], 'g1-up')).toMatchObject({
      shape: '3x4',
      compact: false,
      check: 'beside',
    });
    // The smallest area in K: 4 × 3, Check beside.
    expect(planPad(ROOMS.minInner, BUTTON.k, 'k')).toMatchObject({
      shape: '4x3',
      compact: true,
      check: 'beside',
    });
    // A portrait area stacks the controls under the question.
    expect(planPad(ROOMS.portrait, BUTTON.k, 'k').stacked).toBe(true);
    expect(ROOMS.portrait.w).toBeLessThan(STACK_BELOW_W);
  });

  it('the controls it tries are in order of roominess, and their sizes add up', () => {
    const sizes = PAD_CONTROLS.map((c) => padControlsSize(c, BUTTON.k, 'k'));
    expect(PAD_CONTROLS[0]).toEqual({ shape: '3x4', compact: false, check: 'under' });
    expect(sizes[0]?.h).toBe(4 * 96 + 3 * 12 + 16 + 102);
    expect(sizes.at(-1)).toEqual({ w: 4 * 80 + 3 * 12 + 16 + 114, h: 3 * 84 + 2 * 12 });
  });

  it('a room too small for any controls returns the smallest, marked as not fitting', () => {
    const plan = planPad({ w: 400, h: 200 }, BUTTON.k, 'k');
    expect(plan.fits).toBe(false);
    expect(plan).toMatchObject({ shape: '4x3', compact: true, check: 'beside' });
    expect(plan.ask.w).toBeGreaterThanOrEqual(MIN_ASK.w);
  });
});

describe('the one-row pad (legibility bars)', () => {
  it('is 11 keys of 64 px, 12 px apart, and leaves the question the room less Check', () => {
    expect(padRowSize('g1-up', false)).toEqual({ w: 11 * 64 + 10 * 12, h: 68 });
    expect(padRowSize('g1-up', true).w).toBe(12 * 64 + 11 * 12);
    const row = planPadRow(ROOMS.pierG1960, { w: 84, h: 72 }, 'g1-up', false);
    expect(row?.keys.w).toBeLessThanOrEqual(ROOMS.pierG1960.w);
    expect(row?.ask).toEqual({ w: 858 - 84 - ASK_GAP, h: 358 - 68 - ASK_GAP });
  });

  it('K keys wider than the room in one row take two rows, the question the whole width', () => {
    // 1000 px of 80 px keys in 858: two rows of six (540 × 180) with Check beside them.
    expect(planPadRow(ROOMS.pierK960, BUTTON.k, 'k', false)).toEqual({
      ask: { w: 858, h: 366 - 180 - 24 },
      keys: { w: 540, h: 180 },
      shape: 'rows',
    });
  });

  it('never for portrait rooms or a row wider than the room', () => {
    expect(planPadRow(ROOMS.portrait, BUTTON['g1-up'], 'g1-up', false)).toBeNull();
    expect(planPadRow({ w: 860, h: 358 }, BUTTON['g1-up'], 'g1-up', true)).toBeNull();
  });
});

describe('a sentence on two rows (legibility bars)', () => {
  // 10 × 8 = 10 × 4 + 10 × 4 = □ + □ = □
  const W = [36, 20, 18, 20, 36, 20, 18, 20, 36, 20, 18, 20, 64, 20, 64, 20, 64];
  const EQ = W.map((_, i) => i === 3 || i === 11 || i === 15);

  it('breaks only before an "=", the narrowest wider row, indented under the first "="', () => {
    const b = planBreak(W, EQ, 16, 520);
    expect(b?.at).toBe(11);
    expect(EQ[b?.at ?? 0]).toBe(true);
    expect(b?.indent).toBe(36 + 20 + 18 + 3 * 16);
    expect(b?.w).toBeLessThanOrEqual(520);
  });

  it('null when no row fits, or with no "=" to break before', () => {
    expect(planBreak(W, EQ, 16, 200)).toBeNull();
    expect(planBreak([64, 40, 64], [false, false, false], 16, 100)).toBeNull();
  });
});

describe('a picture with numerals to read beside the sentence (#333)', () => {
  const line = (...labels: string[]): LineSpec => ({
    kind: 'number-line',
    min: 0,
    max: labels.length + 1,
    ticksEvery: 1,
    labelsEvery: null,
    marks: labels.map((label, i) => ({ at: i + 1, label })),
  });
  const DENSE = line('100', '?', '?', '?', '104');
  const SPARSE = line('47', '?', '49');
  const WIDEST: AreaModelSpec = {
    kind: 'area-model',
    w: 9999,
    h: 9,
    unknown: 'area',
    unit: 'none',
    split: { parts: [9000, 900, 90, 9], scale: 'schematic' },
  };
  /** The question's box in kindergarten's 960 × 600 pad row, and the strip beside its keys. */
  const ask = { w: 858, h: 162 };
  const strip = { w: 156, h: 180 };

  it('keeps the width its numerals need at 32 px, and leaves the sentence its own', () => {
    for (const spec of [DENSE, SPARSE]) {
      const w = besidePictureW(spec) - SNUG_CARD;
      const l = fitLabelledLine(spec, { w, h: ask.h - SNUG_CARD });
      expect(l?.levels).toBe(1);
      expect(l?.numeralPx).toBeGreaterThanOrEqual(32);
    }
    const w = besidePictureW(WIDEST);
    expect(splitNumeralPx(WIDEST, { w, h: ask.h })).toBeGreaterThanOrEqual(32);
    // "9 × 9,999 = ☐" with a five-digit box is about 375 px wide at 32 px.
    expect(ask.w - w - ASK_GAP).toBeGreaterThanOrEqual(380);
  });

  it('knows the strip beside the kindergarten keys cannot hold them', () => {
    expect(pictureTooSmallIn(DENSE, strip)).toBe(true);
    expect(pictureTooSmallIn(WIDEST, strip)).toBe(true);
    expect(pictureTooSmallIn(line('7', '?'), { w: 300, h: 180 })).toBe(false);
    expect(pictureTooSmallIn(WIDEST, { w: 640, h: 220 })).toBe(false);
  });

  it('starts under the keys where they leave it too little beside them', () => {
    // The question's box beside kindergarten's keys on the pier at 960 × 600, and once the
    // feedback has taken a few pixels of the room's height.
    for (const h of [366, 360]) {
      const beside = { w: 366, h };
      expect(askModes(WIDEST, beside, { strip })).toEqual(['beside', 'fit', 'keep']);
      // A one-row pad keeps the room's width for the picture: no strip to pass over.
      expect(askModes(WIDEST, beside, { strip: null })).toEqual(['row', 'beside', 'fit', 'keep']);
      // "3 × 1,233" reads there at 32.8 px, and so do the dense line's labels on two rows.
      const small: AreaModelSpec = {
        ...WIDEST,
        w: 1233,
        h: 3,
        split: { parts: [1000, 200, 30, 3], scale: 'schematic' },
      };
      for (const spec of [small, DENSE]) {
        expect(askModes(spec, beside, { strip })).toEqual(['fit', 'keep', 'beside']);
      }
    }
  });

  it('tries the layouts in their own order where the first can hold them', () => {
    const tablet = planPad(ROOMS.tablet, BUTTON.k, 'k').ask;
    for (const spec of [SPARSE, WIDEST]) {
      expect(askModes(spec, tablet, { strip: null })).toEqual(['fit', 'keep', 'row', 'beside']);
    }
    // The strip alone is too small: it is passed over, the rest stand.
    expect(askModes(WIDEST, tablet, { strip })).toEqual(['fit', 'keep', 'beside']);
    // No one-row pad in a portrait room: nothing else to start with.
    expect(askModes(WIDEST, { w: 300, h: 150 }, null)).toEqual(['fit', 'keep']);
  });

  it('asks nothing for any other picture: its layout is the one it had', () => {
    const others: Stimulus[] = [
      { kind: 'none' },
      { kind: 'number-line', min: 0, max: 20, ticksEvery: 1, labelsEvery: 5 },
      { kind: 'area-model', w: 5, h: 2, unknown: 'area', unit: 'none' },
      { kind: 'ten-frame', frames: 2, filled: [10, 3] },
    ];
    for (const spec of others) {
      expect(besidePictureW(spec)).toBe(0);
      expect(pictureTooSmallIn(spec, strip)).toBe(false);
      expect(askModes(spec, strip, { strip })).toEqual(['fit', 'keep', 'row', 'beside']);
    }
  });
});
